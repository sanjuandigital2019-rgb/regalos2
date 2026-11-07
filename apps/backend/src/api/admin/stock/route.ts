import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { loadStockOverview } from "../../../lib/stock"

/**
 * GET /admin/stock: stock de cada producto en cada punto aliado.
 * Filtros: q (nombre o sku), low_only=true (solo lo que esta bajo el minimo).
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { locations, items } = await loadStockOverview(req.scope)
  const q = String(req.query.q ?? "").trim().toLowerCase()
  const lowOnly = req.query.low_only === "true"

  const filtered = items.filter((item) => {
    if (q && !item.title.toLowerCase().includes(q) && !(item.sku ?? "").toLowerCase().includes(q)) {
      return false
    }
    if (lowOnly && !Object.values(item.levels).some((l) => l.low)) {
      return false
    }
    return true
  })

  res.json({ locations, items: filtered, count: filtered.length })
}
