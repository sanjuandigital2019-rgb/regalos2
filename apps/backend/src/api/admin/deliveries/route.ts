import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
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

  // La busqueda va en la consulta, antes de paginar: si no, solo buscaba en la primera pagina
  const q = String(req.query.q ?? "").trim().slice(0, 80)
  if (q) {
    const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
    const number = /^#?\d+$/.test(q) ? Number(q.replace("#", "")) : null
    filters.$or = [
      { recipient_name: { $ilike: like } },
      { pickup_name: { $ilike: like } },
      ...(number !== null ? [{ order_display_id: number }] : []),
    ]
  }

  const take = Math.min(Number(req.query.limit ?? 100) || 100, 200)
  const skip = Math.max(Number(req.query.offset ?? 0) || 0, 0)
  const [deliveries, count] = await deliveryService.listAndCountDeliveries(filters, {
    relations: ["events"],
    order: { scheduled_date: "ASC", created_at: "ASC" },
    take,
    skip,
  })
  const rows = deliveries.map((d) => ({ ...d, status_label: DELIVERY_STATUS_LABELS[d.status as DeliveryStatus] }))

  res.json({ deliveries: rows, count: rows.length, total: count, offset: skip, limit: take, counts: await countByStatus(req) })
}

/** Cuantas entregas hay en cada estado, en una sola consulta agrupada. */
async function countByStatus(req: AuthenticatedMedusaRequest): Promise<Record<DeliveryStatus, number>> {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const rows: { status: DeliveryStatus; n: string | number }[] = await knex("delivery")
    .select("status")
    .count({ n: "*" })
    .whereNull("deleted_at")
    .groupBy("status")
  const counts = Object.fromEntries(
    (Object.keys(DELIVERY_STATUS_LABELS) as DeliveryStatus[]).map((s) => [s, 0])
  ) as Record<DeliveryStatus, number>
  for (const row of rows) {
    if (row.status in counts) counts[row.status] = Number(row.n)
  }
  return counts
}
