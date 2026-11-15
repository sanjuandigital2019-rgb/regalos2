import { emitEventStep } from "@medusajs/medusa/core-flows"
import { createWorkflow, transform, when, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { ChangeStatusInput, changeDeliveryStatusStep } from "./steps/change-status"

/** Cambia el estado de una entrega, valida el paso y deja el historial. Al entregar, avisa con un evento. */
export const changeDeliveryStatusWorkflow = createWorkflow(
  "change-delivery-status",
  (input: ChangeStatusInput) => {
    const updated = changeDeliveryStatusStep(input)

    when({ input }, ({ input }) => input.to === "delivered").then(() => {
      emitEventStep({
        eventName: "delivery.delivered",
        data: transform({ updated }, ({ updated }) => ({ delivery_id: updated.id })),
      })
    })

    return new WorkflowResponse(updated)
  }
)
