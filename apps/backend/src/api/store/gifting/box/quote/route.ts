import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { quoteBox } from "../../../../../lib/gift-box"
import { StoreBoxQuoteType } from "../../validators"

/** POST /store/gifting/box/quote: valida la caja y calcula el precio final. */
export async function POST(req: MedusaRequest<StoreBoxQuoteType>, res: MedusaResponse) {
  res.json({ quote: await quoteBox(req.scope, req.validatedBody) })
}
