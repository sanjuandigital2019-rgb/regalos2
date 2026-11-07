import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { UpsertThresholdInput, upsertThresholdStep } from "./steps/upsert-threshold"

/** Define el minimo y el objetivo de reposicion de un item (general o por punto). */
export const setStockThresholdWorkflow = createWorkflow(
  "set-stock-threshold",
  (input: UpsertThresholdInput) => {
    return new WorkflowResponse(upsertThresholdStep(input))
  }
)
