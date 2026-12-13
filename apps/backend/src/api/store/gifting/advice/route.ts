import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { adviseGifts } from "../../../../lib/advice-ai"
import { allowAiCall } from "../../../../lib/ai-limits"
import { dedicationsEnabled } from "../../../../lib/dedication-ai"
import { StoreAdviceType } from "../validators"

/** POST /store/gifting/advice: de los regalos que cumplen, elige los mejores y explica por qué. */
export async function POST(req: MedusaRequest<StoreAdviceType>, res: MedusaResponse) {
  if (!dedicationsEnabled()) {
    return res.status(503).json({ message: "El consejo con IA no está disponible." })
  }
  if (!(await allowAiCall(req))) {
    return res.status(429).json({ message: "Pediste varios consejos seguidos. Esperá un momento." })
  }
  const { answers, candidates } = req.validatedBody
  const picks = await adviseGifts(answers, candidates)
  res.setHeader("Cache-Control", "no-store")
  res.json({ picks })
}
