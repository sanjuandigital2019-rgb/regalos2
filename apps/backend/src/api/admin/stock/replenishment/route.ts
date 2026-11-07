import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { loadReplenishment } from "../../../../lib/stock"

/** GET /admin/stock/replenishment: lo que esta bajo el minimo y cuanto reponer. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const lines = await loadReplenishment(req.scope)
  res.json({ lines, count: lines.length })
}
