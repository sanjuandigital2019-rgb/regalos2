import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { DELIVERY_MODULE } from "../../../../../modules/delivery"
import DeliveryModuleService from "../../../../../modules/delivery/service"
import { DELIVERY_STATUS_LABELS, DeliveryStatus } from "../../../../../modules/delivery/types"
import { changeDeliveryStatusWorkflow } from "../../../../../workflows/deliveries/change-delivery-status"
import { AdminChangeDeliveryStatusType } from "../../validators"

/** POST /admin/deliveries/:id/status: avanza, marca un problema o cancela. */
export async function POST(req: AuthenticatedMedusaRequest<AdminChangeDeliveryStatusType>, res: MedusaResponse) {
  const { status, ...rest } = req.validatedBody
  await changeDeliveryStatusWorkflow(req.scope).run({
    input: { delivery_id: req.params.id, to: status, ...rest, actor_id: req.auth_context.actor_id },
  })
  const deliveryService: DeliveryModuleService = req.scope.resolve(DELIVERY_MODULE)
  const delivery = await deliveryService.retrieveDelivery(req.params.id, { relations: ["events"] })
  res.json({ delivery: { ...delivery, status_label: DELIVERY_STATUS_LABELS[delivery.status as DeliveryStatus] } })
}
