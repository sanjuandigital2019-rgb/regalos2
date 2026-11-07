import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { createDeliveryForOrderStep } from "./steps/create-delivery"

export const createDeliveryForOrderWorkflow = createWorkflow(
  "create-delivery-for-order",
  (input: { order_id: string }) => new WorkflowResponse(createDeliveryForOrderStep(input))
)
