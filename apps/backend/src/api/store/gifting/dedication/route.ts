import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { dedicationsEnabled, writeDedication } from "../../../../lib/dedication-ai"
import { RateLimiter } from "../../../../modules/gifting/dedication"
import { StoreDedicationType } from "../validators"

// Cada llamada cuesta dinero: se limita por visitante y, como tope de gasto, en total
const perVisitor = new RateLimiter([
  { windowMs: 60_000, max: 4 },
  { windowMs: 3_600_000, max: 20 },
])
const overall = new RateLimiter([{ windowMs: 3_600_000, max: Number(process.env.DEDICATION_MAX_PER_HOUR ?? 300) }])

const visitor = (req: MedusaRequest) =>
  (req.headers["x-forwarded-for"]?.toString().split(",")[0] ?? req.ip ?? "desconocido").trim()

/** GET /store/gifting/dedication: dice si la tienda puede escribir dedicatorias con IA. */
export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  res.json({ enabled: dedicationsEnabled() })
}

/** POST /store/gifting/dedication: sugiere una dedicatoria para la tarjeta de la caja. */
export async function POST(req: MedusaRequest<StoreDedicationType>, res: MedusaResponse) {
  if (!dedicationsEnabled()) {
    return res.status(503).json({ message: "Las dedicatorias con IA no están disponibles." })
  }
  if (!perVisitor.take(visitor(req)) || !overall.take("global")) {
    return res.status(429).json({ message: "Pediste varias dedicatorias seguidas. Esperá un momento y probá de nuevo." })
  }

  const body = req.validatedBody
  const message = await writeDedication({
    tone: body.tone,
    about: body.about,
    items: body.items ?? [],
    max_length: body.max_length,
  })
  res.setHeader("Cache-Control", "no-store")
  res.json({ message })
}
