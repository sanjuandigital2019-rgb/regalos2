import type { MedusaRequest } from "@medusajs/framework/http"
import { RateLimiter } from "../modules/gifting/dedication"

// Cada llamada a la IA cuesta dinero: se limita por visitante y, como tope de gasto, en total
export const perVisitor = new RateLimiter([
  { windowMs: 60_000, max: 6 },
  { windowMs: 3_600_000, max: 40 },
])
// Una conversación hace muchas llamadas seguidas, así que tiene su propio límite por visitante
export const perVisitorChat = new RateLimiter([
  { windowMs: 60_000, max: 12 },
  { windowMs: 3_600_000, max: 100 },
])
export const overall = new RateLimiter([
  { windowMs: 3_600_000, max: Number(process.env.AI_MAX_PER_HOUR ?? process.env.DEDICATION_MAX_PER_HOUR ?? 1000) },
])

/** Quién llama: la tienda reenvía la IP del visitante en x-forwarded-for. */
export const visitorOf = (req: MedusaRequest) =>
  (req.headers["x-forwarded-for"]?.toString().split(",")[0] ?? req.ip ?? "desconocido").trim()

/** true si puede seguir. Cuenta contra el visitante y contra el total. */
export const allowAiCall = (req: MedusaRequest) => perVisitor.take(visitorOf(req)) && overall.take("global")

/** Igual, para el chat de Chispa. */
export const allowChatCall = (req: MedusaRequest) => perVisitorChat.take(visitorOf(req)) && overall.take("global")
