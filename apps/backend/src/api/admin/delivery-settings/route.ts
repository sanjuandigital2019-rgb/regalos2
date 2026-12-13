import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { DELIVERY_MODULE } from "../../../modules/delivery"
import { localNow } from "../../../modules/delivery/engine/local-time"
import DeliveryModuleService from "../../../modules/delivery/service"

/** GET /admin/delivery-settings: tarifas con recargos, franjas y feriados (desde hace un mes). */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const svc: DeliveryModuleService = req.scope.resolve(DELIVERY_MODULE)
  const since = new Date(`${localNow().date}T00:00:00Z`)
  since.setUTCDate(since.getUTCDate() - 31)

  const [rates, windows, holidays] = await Promise.all([
    svc.listDeliveryRates({}, { relations: ["surcharges"], order: { created_at: "ASC" } }),
    svc.listDeliveryWindows({}, { order: { sort_order: "ASC", starts_at: "ASC" } }),
    svc.listHolidays({ date: { $gte: since.toISOString().slice(0, 10) } }, { order: { date: "ASC" } }),
  ])

  res.json({
    rates: rates.map((r) => ({
      ...r,
      base_amount: Number(r.base_amount),
      per_km_amount: Number(r.per_km_amount),
      split_surcharge_amount: Number(r.split_surcharge_amount),
    })),
    windows,
    holidays,
  })
}
