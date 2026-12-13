import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { loadSalesReport, periodOf } from "./load"

/** GET /admin/sales?days=7|30|90: ventas reales del periodo (pedidos no cancelados). */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const report = await loadSalesReport(req.scope, periodOf(req.query.days))
  res.json({ report })
}
