import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { dedicationsEnabled, writeDedication } from "../../../../lib/dedication-ai"
import { allowAiCall } from "../../../../lib/ai-limits"
import { StoreDedicationType } from "../validators"

/** GET /store/gifting/dedication: dice si la tienda puede escribir dedicatorias con IA. */
export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  res.json({ enabled: dedicationsEnabled() })
}

/** POST /store/gifting/dedication: sugiere una dedicatoria para la tarjeta de la caja. */
export async function POST(req: MedusaRequest<StoreDedicationType>, res: MedusaResponse) {
  if (!dedicationsEnabled()) {
    return res.status(503).json({ message: "Las dedicatorias con IA no están disponibles." })
  }
  if (!(await allowAiCall(req))) {
    return res.status(429).json({ message: "Pediste varias dedicatorias seguidas. Esperá un momento y probá de nuevo." })
  }

  const body = req.validatedBody
  const message = await writeDedication({
    tone: body.tone,
    about: body.about,
    items: body.items ?? [],
    draft: body.draft,
    max_length: body.max_length,
  })
  res.setHeader("Cache-Control", "no-store")
  res.json({ message })
}
