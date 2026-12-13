import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { loadExperienceCatalog } from "../../../../lib/experience-catalog"

/** GET /store/gifting/experience: catálogo de la Experiencia con precios y stock reales. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json(await loadExperienceCatalog(req.scope))
}
