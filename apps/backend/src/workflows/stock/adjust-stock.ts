import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { planAdjustment, QuantityMode } from "../../modules/partner/stock"
import { buildMovements } from "./build-movements"
import { applyStockChangesStep } from "./steps/apply-stock-changes"
import { ensureValidPlanStep } from "./steps/ensure-valid-plan"
import { loadStockContextStep } from "./steps/load-stock-context"
import { notifyLowStockStep } from "./steps/notify-low-stock"
import { recordStockMovementsStep } from "./steps/record-stock-movements"

export type AdjustStockInput = {
  location_id: string
  /** Ingreso de mercaderia o ajuste (conteo, rotura, perdida) */
  kind: "entry" | "adjustment"
  items: { inventory_item_id: string; mode: QuantityMode; quantity: number }[]
  note?: string | null
  actor_id?: string | null
}

/** Ingresa o ajusta stock de uno o varios productos en un punto. */
export const adjustStockWorkflow = createWorkflow("adjust-stock", (input: AdjustStockInput) => {
  const context = loadStockContextStep(
    transform({ input }, ({ input }) => ({
      inventory_item_ids: input.items.map((i) => i.inventory_item_id),
    }))
  )

  const plan = transform({ input, context }, ({ input, context }) =>
    planAdjustment(
      context.levels,
      input.items.map((i) => ({ ...i, location_id: input.location_id })),
      (id) => context.item_labels[id] ?? id
    )
  )
  const validPlan = ensureValidPlanStep(plan)

  const after = applyStockChangesStep(transform({ validPlan }, ({ validPlan }) => ({ changes: validPlan.changes })))

  const movements = recordStockMovementsStep(
    transform({ input, validPlan, after }, ({ input, validPlan, after }) =>
      buildMovements(validPlan.changes, after, () => input.kind, {
        note: input.note,
        actor_id: input.actor_id,
      })
    )
  )

  notifyLowStockStep({ context, after })

  return new WorkflowResponse(movements)
})
