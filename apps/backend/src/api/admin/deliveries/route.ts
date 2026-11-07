import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { DELIVERY_MODULE } from "../../../modules/delivery"
import DeliveryModuleService from "../../../modules/delivery/service"
import { DELIVERY_STATUS_LABELS, DeliveryStatus } from "../../../modules/delivery/types"

const ACTIVE: DeliveryStatus[] = ["scheduled", "received", "preparing", "ready_for_pickup", "shipped", "problem"]

/**
 * GET /admin/deliveries: fichas de entrega, las mas urgentes primero.
 * status = activas (por defecto), cerradas, todas, o un estado puntual.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const deliveryService: DeliveryModuleService = req.scope.resolve(DELIVERY_MODULE)
  const status = String(req.query.status ?? "active")
  const filters: Record<string, unknown> = {}
  if (status === "active") {
    filters.status = ACTIVE
  } else if (status === "closed") {
    filters.status = ["delivered", "cancelled"]
  } else if (status !== "all") {
    filters.status = status
  }
  if (req.query.stock_location_id) {
    filters.stock_location_id = String(req.query.stock_location_id)
  }

  const [deliveries, count] = await deliveryService.listAndCountDeliveries(filters, {
    relations: ["events"],
    order: { scheduled_date: "ASC", created_at: "ASC" },
    take: Math.min(Number(req.query.limit ?? 100) || 100, 200),
  })

  const q = String(req.query.q ?? "").trim().toLowerCase()
  const rows = deliveries
    .filter((d) => !q || `${d.order_display_id} ${d.recipient_name} ${d.pickup_name}`.toLowerCase().includes(q))
    .map((d) => ({ ...d, status_label: DELIVERY_STATUS_LABELS[d.status as DeliveryStatus] }))

  const counts = Object.fromEntries(
    await Promise.all(
      (Object.keys(DELIVERY_STATUS_LABELS) as DeliveryStatus[]).map(async (s) => [
        s,
        (await deliveryService.listAndCountDeliveries({ status: s }, { take: 1 }))[1],
      ])
    )
  )
  res.json({ deliveries: rows, count: rows.length, total: count, counts })
}
