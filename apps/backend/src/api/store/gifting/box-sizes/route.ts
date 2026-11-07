import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { loadBoxSizes } from "../../../../lib/gift-box"

/** GET /store/gifting/box-sizes: tamaños de caja activos con su precio. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ box_sizes: await loadBoxSizes(req.scope) })
}
