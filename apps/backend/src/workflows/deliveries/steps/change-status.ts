import { MedusaError, Modules } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { DELIVERY_MODULE } from "../../../modules/delivery"
import DeliveryModuleService from "../../../modules/delivery/service"
import { DELIVERY_STATUS_LABELS, DeliveryStatus, statusChangeError } from "../../../modules/delivery/types"

export type ChangeStatusInput = {
  delivery_id: string
  to: DeliveryStatus
  note?: string | null
  problem_reason?: string | null
  carrier_name?: string | null
  tracking_url?: string | null
  actual_cost?: number | null
  actor_id?: string | null
}

export const changeDeliveryStatusStep = createStep(
  "change-delivery-status",
  async (input: ChangeStatusInput, { container }) => {
    const deliveryService: DeliveryModuleService = container.resolve(DELIVERY_MODULE)
    const delivery = await deliveryService.retrieveDelivery(input.delivery_id)

    const carrier = input.carrier_name ?? delivery.carrier_name
    const error = statusChangeError({
      from: delivery.status as DeliveryStatus,
      to: input.to,
      previous: delivery.previous_status as DeliveryStatus | null,
      problem_reason: input.problem_reason,
      carrier_name: carrier,
    })
    if (error) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, error)
    }

    const leavingProblem = delivery.status === "problem"
    const updated = await deliveryService.updateDeliveries({
      id: delivery.id,
      status: input.to,
      previous_status: input.to === "problem" ? delivery.status : null,
      problem_reason: input.to === "problem" ? input.problem_reason!.trim() : leavingProblem ? null : delivery.problem_reason,
      ...(input.carrier_name ? { carrier_name: input.carrier_name.trim() } : {}),
      ...(input.tracking_url !== undefined ? { tracking_url: input.tracking_url } : {}),
      ...(input.actual_cost != null ? { actual_cost: input.actual_cost } : {}),
      ...(input.actor_id && !delivery.guardian_user_id ? { guardian_user_id: input.actor_id } : {}),
    })
    const event = await deliveryService.createDeliveryEvents({
      delivery_id: delivery.id,
      from_status: delivery.status,
      to_status: input.to,
      note: input.to === "problem" ? input.problem_reason!.trim() : (input.note ?? null),
      actor_id: input.actor_id ?? null,
    })

    // Un problema avisa a todos los Guardianes en la campana
    if (input.to === "problem") {
      await container.resolve(Modules.NOTIFICATION).createNotifications({
        to: "",
        channel: "feed",
        template: "admin-ui",
        data: {
          title: `Problema en el pedido #${delivery.order_display_id ?? ""}`,
          description: `${delivery.pickup_name}: ${input.problem_reason!.trim()}`,
        },
      })
    }

    return new StepResponse(updated, {
      id: delivery.id,
      status: delivery.status,
      previous_status: delivery.previous_status,
      problem_reason: delivery.problem_reason,
      carrier_name: delivery.carrier_name,
      tracking_url: delivery.tracking_url,
      guardian_user_id: delivery.guardian_user_id,
      event_id: event.id,
    })
  },
  async (before, { container }) => {
    if (!before) {
      return
    }
    const deliveryService: DeliveryModuleService = container.resolve(DELIVERY_MODULE)
    const { event_id, ...fields } = before
    await deliveryService.updateDeliveries(fields)
    await deliveryService.deleteDeliveryEvents(event_id)
  }
)

export const statusLabel = (status: DeliveryStatus) => DELIVERY_STATUS_LABELS[status]
