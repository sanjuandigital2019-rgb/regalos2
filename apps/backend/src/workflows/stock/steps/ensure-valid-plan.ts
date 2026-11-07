import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { StockPlan } from "../../../modules/partner/stock"

/** Corta la operacion antes de tocar el stock si el plan tiene errores. */
export const ensureValidPlanStep = createStep("ensure-valid-plan", async (plan: StockPlan) => {
  if (plan.errors.length) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, plan.errors.join(" "))
  }
  if (!plan.changes.length) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "No hay cambios de stock para aplicar.")
  }
  return new StepResponse(plan)
})
