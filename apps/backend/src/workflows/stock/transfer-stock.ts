import { generateEntityId } from "@medusajs/framework/utils"
import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { planTransfer } from "../../modules/partner/stock"
import { buildMovements } from "./build-movements"
import { applyStockChangesStep } from "./steps/apply-stock-changes"
import { ensureValidPlanStep } from "./steps/ensure-valid-plan"
import { loadStockContextStep } from "./steps/load-stock-context"
import { notifyLowStockStep } from "./steps/notify-low-stock"
import { recordStockMovementsStep } from "./steps/record-stock-movements"

export type TransferStockInput = {
  from_location_id: string
  to_location_id: string
  items: { inventory_item_id: string; quantity: number }[]
  note?: string | null
  actor_id?: string | null
}

/** Mueve unidades disponibles de un punto aliado a otro. */
export const transferStockWorkflow = createWorkflow("transfer-stock", (input: TransferStockInput) => {
  const context = loadStockContextStep(
    transform({ input }, ({ input }) => ({
      inventory_item_ids: input.items.map((i) => i.inventory_item_id),
    }))
  )

  const plan = transform({ input, context }, ({ input, context }) =>
    planTransfer(
      context.levels,
      input.from_location_id,
      input.to_location_id,
      input.items,
      (id) => context.item_labels[id] ?? id
    )
  )
  const validPlan = ensureValidPlanStep(plan)

  const after = applyStockChangesStep(transform({ validPlan }, ({ validPlan }) => ({ changes: validPlan.changes })))

  const movements = recordStockMovementsStep(
    transform({ input, validPlan, after }, ({ input, validPlan, after }) =>
      buildMovements(
        validPlan.changes,
        after,
        (c) => (c.delta < 0 ? "transfer_out" : "transfer_in"),
        { reference: generateEntityId(undefined, "stxf"), note: input.note, actor_id: input.actor_id }
      )
    )
  )

  notifyLowStockStep({ context, after })

  return new WorkflowResponse(movements)
})
