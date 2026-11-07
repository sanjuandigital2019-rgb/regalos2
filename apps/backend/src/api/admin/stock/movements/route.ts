import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { listPointLocations, listStockItems } from "../../../../lib/stock"
import { PARTNER_MODULE } from "../../../../modules/partner"
import PartnerModuleService from "../../../../modules/partner/service"
import { STOCK_MOVEMENT_LABELS, StockMovementKind } from "../../../../modules/partner/stock"

/**
 * GET /admin/stock/movements: historial de movimientos, del mas reciente al
 * mas antiguo. Filtros: location_id, inventory_item_id, limit, offset.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const partnerService: PartnerModuleService = req.scope.resolve(PARTNER_MODULE)
  const limit = Math.min(Number(req.query.limit ?? 50) || 50, 200)
  const offset = Number(req.query.offset ?? 0) || 0

  const filters: Record<string, string> = {}
  if (req.query.location_id) {
    filters.stock_location_id = String(req.query.location_id)
  }
  if (req.query.inventory_item_id) {
    filters.inventory_item_id = String(req.query.inventory_item_id)
  }

  const [movements, count] = await partnerService.listAndCountStockMovements(filters, {
    order: { created_at: "DESC" },
    take: limit,
    skip: offset,
  })

  const itemIds = [...new Set(movements.map((m) => m.inventory_item_id))]
  const [locations, { items }] = await Promise.all([
    listPointLocations(req.scope),
    itemIds.length ? listStockItems(req.scope, { ids: itemIds }) : Promise.resolve({ items: [] }),
  ])

  res.json({
    movements: movements.map((m) => ({
      ...m,
      kind_label: STOCK_MOVEMENT_LABELS[m.kind as StockMovementKind],
      item_title: items.find((i) => i.id === m.inventory_item_id)?.title ?? m.inventory_item_id,
      item_sku: items.find((i) => i.id === m.inventory_item_id)?.sku ?? null,
      location_name: locations.find((l) => l.id === m.stock_location_id)?.name ?? m.stock_location_id,
    })),
    count,
    limit,
    offset,
  })
}
