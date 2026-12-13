import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import Redis from "ioredis"

/**
 * GET /ready: para el monitor de disponibilidad (UptimeRobot, Better Stack).
 * A diferencia de /health, que solo dice que el proceso vive, prueba la base
 * y Redis. No devuelve detalles internos: solo que parte falla.
 */
let redis: Redis | null = null

const withTimeout = <T>(promise: Promise<T>, ms: number) =>
  Promise.race([promise, new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), ms))])

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const checks: Record<string, "ok" | "falla"> = {}

  try {
    const db = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
    await withTimeout(db.raw("select 1"), 3000)
    checks.base = "ok"
  } catch {
    checks.base = "falla"
  }

  const url = process.env.REDIS_URL
  if (url) {
    try {
      redis ??= new Redis(url, { maxRetriesPerRequest: 1, enableOfflineQueue: false, lazyConnect: true })
      if (redis.status === "wait") await redis.connect()
      await withTimeout(redis.ping(), 3000)
      checks.redis = "ok"
    } catch {
      checks.redis = "falla"
    }
  }

  const ok = Object.values(checks).every((v) => v === "ok")
  res.setHeader("Cache-Control", "no-store")
  res.status(ok ? 200 : 503).json({ ok, checks })
}
