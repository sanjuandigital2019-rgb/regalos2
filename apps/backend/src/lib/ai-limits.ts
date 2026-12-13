import type { MedusaRequest } from "@medusajs/framework/http"
import { createHmac, timingSafeEqual } from "crypto"
import Redis from "ioredis"

/**
 * Limites de uso de la IA. Cada llamada cuesta dinero, asi que se cuenta por
 * visitante y, como tope de gasto, en total por hora y por dia.
 *
 * Los contadores viven en Redis: sobreviven a reinicios y valen para todas las
 * instancias del backend. Sin REDIS_URL (desarrollo y tests) se cuentan en memoria.
 */

export interface Counter {
  /** Suma 1 a la clave y devuelve el total; la clave vence a los ttlSeconds de creada. */
  incr(key: string, ttlSeconds: number): Promise<number>
}

export class MemoryCounter implements Counter {
  private values = new Map<string, { count: number; expiresAt: number }>()

  constructor(private readonly now: () => number = Date.now) {}

  async incr(key: string, ttlSeconds: number): Promise<number> {
    const t = this.now()
    const current = this.values.get(key)
    const entry =
      current && current.expiresAt > t ? current : { count: 0, expiresAt: t + ttlSeconds * 1000 }
    entry.count += 1
    this.values.set(key, entry)
    // Evita que el mapa crezca sin fin
    if (this.values.size > 10_000) {
      for (const [k, v] of this.values) {
        if (v.expiresAt <= t) this.values.delete(k)
      }
    }
    return entry.count
  }
}

class RedisCounter implements Counter {
  constructor(private readonly redis: Redis) {}

  async incr(key: string, ttlSeconds: number): Promise<number> {
    const [[, count]] = (await this.redis
      .multi()
      .incr(key)
      .expire(key, ttlSeconds, "NX")
      .exec()) as [[Error | null, number], unknown]
    return count
  }
}

export type Rule = { name: string; windowSeconds: number; max: number }

/**
 * Cuenta el intento en cada ventana fija y dice si entra en todas. Un intento
 * rechazado tambien cuenta: quien insiste sin parar no gana cupo.
 */
export async function withinLimits(counter: Counter, key: string, rules: Rule[], now = Date.now()) {
  const counts = await Promise.all(
    rules.map((rule) => {
      const bucket = Math.floor(now / 1000 / rule.windowSeconds)
      return counter.incr(`ai:${rule.name}:${key}:${bucket}`, rule.windowSeconds)
    })
  )
  return counts.every((count, i) => count <= rules[i].max)
}

const num = (value: string | undefined, fallback: number) => {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? n : fallback
}

const PER_VISITOR: Rule[] = [
  { name: "v-min", windowSeconds: 60, max: 6 },
  { name: "v-hour", windowSeconds: 3600, max: 40 },
]
// Una conversacion hace muchas llamadas seguidas, asi que tiene su propio limite por visitante
const PER_VISITOR_CHAT: Rule[] = [
  { name: "c-min", windowSeconds: 60, max: 12 },
  { name: "c-hour", windowSeconds: 3600, max: 100 },
]
const overallRules = (): Rule[] => [
  { name: "all-hour", windowSeconds: 3600, max: num(process.env.AI_MAX_PER_HOUR, 400) },
  { name: "all-day", windowSeconds: 86_400, max: num(process.env.AI_MAX_PER_DAY, 3000) },
]

let counter: Counter | undefined

function getCounter(): Counter {
  if (!counter) {
    const url = process.env.REDIS_URL
    counter = url
      ? new RedisCounter(new Redis(url, { maxRetriesPerRequest: 2, enableOfflineQueue: false, lazyConnect: false }))
      : new MemoryCounter()
  }
  return counter
}

/** Solo para tests: reemplaza el contador. */
export function setCounterForTests(value: Counter | undefined) {
  counter = value
}

/** Firma con la que la tienda certifica la IP del visitante que la llama. */
export function visitorSignature(secret: string, ip: string): string {
  return createHmac("sha256", secret).update(`visitor:${ip}`).digest("hex")
}

/**
 * Quien llama. La tienda llama desde su servidor, asi que reenvia la IP del
 * visitante firmada con STOREFRONT_SHARED_SECRET; sin firma valida se usa la IP
 * de la conexion (Express ya toma la que agrega el proxy de confianza), nunca un
 * encabezado que cualquiera puede inventar.
 */
export function visitorOf(
  req: Pick<MedusaRequest, "headers" | "ip">,
  secret = process.env.STOREFRONT_SHARED_SECRET
): string {
  const ip = req.headers["x-visitor-ip"]?.toString().trim()
  const signature = req.headers["x-visitor-signature"]?.toString().trim()
  if (secret && ip && signature && ip.length <= 64) {
    const expected = Buffer.from(visitorSignature(secret, ip))
    const given = Buffer.from(signature)
    if (expected.length === given.length && timingSafeEqual(expected, given)) {
      return ip
    }
  }
  return req.ip ?? "desconocido"
}

async function allow(req: MedusaRequest, rules: Rule[]): Promise<boolean> {
  try {
    const c = getCounter()
    return (await withinLimits(c, visitorOf(req), rules)) && (await withinLimits(c, "global", overallRules()))
  } catch {
    // Si Redis no responde no se gasta a ciegas: se rechaza
    return false
  }
}

/** true si puede seguir. Cuenta contra el visitante y contra el total. */
export const allowAiCall = (req: MedusaRequest) => allow(req, PER_VISITOR)

/** Igual, para el chat de Chispa. */
export const allowChatCall = (req: MedusaRequest) => allow(req, PER_VISITOR_CHAT)

const PER_ADMIN: Rule[] = [
  { name: "a-min", windowSeconds: 60, max: 3 },
  { name: "a-day", windowSeconds: 86_400, max: 30 },
]

/** Para el resumen de ventas del admin: cuenta por usuario del panel y contra el total. */
export async function allowAdminAiCall(userId: string): Promise<boolean> {
  try {
    const c = getCounter()
    return (await withinLimits(c, `admin:${userId}`, PER_ADMIN)) && (await withinLimits(c, "global", overallRules()))
  } catch {
    return false
  }
}
