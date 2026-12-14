import type { DbOrTx } from "../db"
import { hit } from "../rate-limit"

/**
 * Limites de uso de la IA. Cada llamada cuesta dinero, asi que se cuenta por
 * visitante y, como tope de gasto, en total por hora y por dia. Los contadores
 * viven en la base (tabla rate_counter): valen para todas las funciones de
 * Vercel a la vez. Un intento rechazado tambien cuenta.
 */
export type Rule = { name: string; windowSeconds: number; max: number }

const num = (value: string | undefined, fallback: number) => {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? n : fallback
}

const PER_VISITOR: Rule[] = [
  { name: "v-min", windowSeconds: 60, max: 6 },
  { name: "v-hour", windowSeconds: 3600, max: 40 },
]

// Una conversacion hace muchas llamadas seguidas, asi que tiene su propio limite
const PER_VISITOR_CHAT: Rule[] = [
  { name: "c-min", windowSeconds: 60, max: 12 },
  { name: "c-hour", windowSeconds: 3600, max: 100 },
]

const PER_ADMIN: Rule[] = [
  { name: "a-min", windowSeconds: 60, max: 3 },
  { name: "a-day", windowSeconds: 86_400, max: 30 },
]

export const overallRules = (env: Record<string, string | undefined> = process.env): Rule[] => [
  { name: "all-hour", windowSeconds: 3600, max: num(env.AI_MAX_PER_HOUR, 400) },
  { name: "all-day", windowSeconds: 86_400, max: num(env.AI_MAX_PER_DAY, 3000) },
]

export async function withinLimits(db: DbOrTx, key: string, rules: Rule[], now = new Date()) {
  const results = []
  for (const rule of rules) {
    results.push(await hit(db, `ai:${rule.name}:${key}`, rule.max, rule.windowSeconds, now))
  }
  return results.every(Boolean)
}

async function allow(db: DbOrTx, key: string, rules: Rule[]) {
  try {
    return (await withinLimits(db, key, rules)) && (await withinLimits(db, "global", overallRules()))
  } catch {
    // Si la base no responde no se gasta a ciegas: se rechaza
    return false
  }
}

export const allowAiCall = (db: DbOrTx, visitor: string) => allow(db, `ip:${visitor}`, PER_VISITOR)
export const allowChatCall = (db: DbOrTx, visitor: string) => allow(db, `ip:${visitor}`, PER_VISITOR_CHAT)
export const allowAdminAiCall = (db: DbOrTx, staffId: string) => allow(db, `admin:${staffId}`, PER_ADMIN)
