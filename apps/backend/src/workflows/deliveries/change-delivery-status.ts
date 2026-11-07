import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { ChangeStatusInput, changeDeliveryStatusStep } from "./steps/change-status"

/** Cambia el estado de una entrega, valida el paso y deja el historial. */
export const changeDeliveryStatusWorkflow = createWorkflow(
  "change-delivery-status",
  (input: ChangeStatusInput) => new WorkflowResponse(changeDeliveryStatusStep(input))
)
