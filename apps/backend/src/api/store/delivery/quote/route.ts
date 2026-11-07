import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { localNow } from "../../../../modules/delivery/engine"
import { quoteDeliveryWorkflow } from "../../../../workflows/quote-delivery"
import { StoreQuoteDeliveryType } from "../validators"

/**
 * POST /store/delivery/quote
 * Devuelve el punto aliado elegido, el costo estimado de envio y, si la
 * franja pedida no es posible, la proxima franja disponible.
 */
export async function POST(
  req: MedusaRequest<StoreQuoteDeliveryType>,
  res: MedusaResponse
) {
  const { result } = await quoteDeliveryWorkflow(req.scope).run({
    input: { ...req.validatedBody, now: localNow() },
  })

  res.json({ quote: result })
}
