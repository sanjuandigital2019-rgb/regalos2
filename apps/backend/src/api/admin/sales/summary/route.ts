import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { allowAdminAiCall } from "../../../../lib/ai-limits"
import { aiEnabled } from "../../../../lib/llm"
import { salesSummary } from "../../../../lib/sales-report"
import { loadSalesReport, periodOf } from "../load"

/**
 * POST /admin/sales/summary: resumen escrito por la IA del reporte del periodo.
 * Solo administradores (los Guardianes no llegan a /admin/sales). La IA recibe
 * solo totales y productos, nunca datos de clientes.
 */
export async function POST(req: AuthenticatedMedusaRequest<{ days?: number }>, res: MedusaResponse) {
  if (!aiEnabled()) {
    return res.status(503).json({ message: "La inteligencia artificial no está configurada." })
  }
  if (!(await allowAdminAiCall(req.auth_context.actor_id))) {
    return res.status(429).json({ message: "Pediste varios resúmenes seguidos. Esperá un rato." })
  }
  const report = await loadSalesReport(req.scope, periodOf(req.body?.days))
  if (!report.orders) {
    return res.json({ summary: "Todavía no hay pedidos en este período para analizar." })
  }
  res.json({ summary: await salesSummary(report) })
}
