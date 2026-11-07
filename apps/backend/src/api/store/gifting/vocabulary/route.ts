import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { GIFT_KINDS, GIFT_TAG_GROUPS } from "../../../../modules/gifting/vocabulary"

/** GET /store/gifting/vocabulary: grupos de etiquetas de regalo con sus nombres. */
export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  res.json({ groups: GIFT_TAG_GROUPS, kinds: GIFT_KINDS })
}
