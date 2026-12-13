import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { deliveryChoiceProblem, FULL_WINDOW_MESSAGE, readDeliveryChoice } from "../../../../lib/delivery-choice"
import { DELIVERY_MODULE } from "../../../../modules/delivery"
import { localNow } from "../../../../modules/delivery/engine/local-time"
import DeliveryModuleService from "../../../../modules/delivery/service"
import { PARTNER_MODULE } from "../../../../modules/partner"
import PartnerModuleService from "../../../../modules/partner/service"

async function context(req: MedusaRequest) {
  const deliveries: DeliveryModuleService = req.scope.resolve(DELIVERY_MODULE)
  const windows = await deliveries.listDeliveryWindows({ is_active: true }, { select: ["starts_at", "ends_at"] })
  const { date, time } = localNow()
  return { today: date, now: time, windows }
}

const invalid = (res: MedusaResponse, message: string) => res.status(400).json({ type: "invalid_data", message })

/** POST /store/carts/:id: lo que se guarda como fecha, franja e instrucciones tiene que tener sentido. */
export async function validateDeliveryChoiceOnUpdate(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const metadata = (req.body as { metadata?: unknown } | undefined)?.metadata
  if (!metadata || typeof metadata !== "object") {
    return next()
  }
  const meta = metadata as Record<string, unknown>
  if (!("delivery_date" in meta) && !("delivery_window" in meta) && !("delivery_instructions" in meta)) {
    return next()
  }
  const problem = deliveryChoiceProblem(meta, await context(req))
  return problem ? invalid(res, problem) : next()
}

/**
 * POST /store/carts/:id/complete: se vuelve a validar al pagar (la fecha pudo
 * pasar desde que se eligio) y se controla que la franja tenga cupo.
 */
export async function validateDeliveryChoiceOnComplete(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [cart],
  } = await query.graph({ entity: "cart", fields: ["id", "metadata"], filters: { id: req.params.id } })
  if (!cart) {
    return next()
  }
  const meta = (cart.metadata ?? {}) as Record<string, unknown>
  const problem = deliveryChoiceProblem(meta, await context(req))
  if (problem) {
    return invalid(res, problem)
  }

  const choice = readDeliveryChoice(meta)
  if (choice.date && choice.window) {
    const partner: PartnerModuleService = req.scope.resolve(PARTNER_MODULE)
    const points = await partner.listPartnerPoints({ is_active: true }, { select: ["prep_capacity_per_window"] })
    const capacity = points.reduce((sum, p) => sum + Number(p.prep_capacity_per_window ?? 0), 0)
    const deliveries: DeliveryModuleService = req.scope.resolve(DELIVERY_MODULE)
    const [, taken] = await deliveries.listAndCountDeliveries(
      {
        scheduled_date: choice.date,
        window_starts_at: choice.window.starts_at,
        window_ends_at: choice.window.ends_at,
        status: { $ne: "cancelled" },
      },
      { select: ["id"], take: 1 }
    )
    if (taken >= capacity) {
      return invalid(res, FULL_WINDOW_MESSAGE)
    }
  }
  next()
}
