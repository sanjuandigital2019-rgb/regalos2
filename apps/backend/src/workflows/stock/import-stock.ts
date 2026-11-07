import { generateEntityId } from "@medusajs/framework/utils"
import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { planAdjustment, StockCsvRow } from "../../modules/partner/stock"
import { buildMovements } from "./build-movements"
import { applyStockChangesStep } from "./steps/apply-stock-changes"
import { ensureValidPlanStep } from "./steps/ensure-valid-plan"
import { resolveImportRows } from "./resolve-import-rows"
import { loadStockContextStep } from "./steps/load-stock-context"
import { notifyLowStockStep } from "./steps/notify-low-stock"
import { recordStockMovementsStep } from "./steps/record-stock-movements"

export type ImportStockInput = {
  rows: StockCsvRow[]
  actor_id?: string | null
}

/** Carga stock desde una planilla: todo o nada, con el detalle de cada error. */
export const importStockWorkflow = createWorkflow("import-stock", (input: ImportStockInput) => {
  const context = loadStockContextStep({})

  const plan = transform({ input, context }, ({ input, context }) => {
    const resolved = resolveImportRows(input.rows, context)
    const planned = planAdjustment(context.levels, resolved.items, (id) => context.item_labels[id] ?? id)
    return { changes: planned.changes, errors: [...resolved.errors, ...planned.errors] }
  })
  const validPlan = ensureValidPlanStep(plan)

  const after = applyStockChangesStep(transform({ validPlan }, ({ validPlan }) => ({ changes: validPlan.changes })))

  const movements = recordStockMovementsStep(
    transform({ input, validPlan, after }, ({ input, validPlan, after }) =>
      buildMovements(validPlan.changes, after, () => "import", {
        reference: generateEntityId(undefined, "stimp"),
        actor_id: input.actor_id,
      })
    )
  )

  notifyLowStockStep({ context, after })

  return new WorkflowResponse(movements)
})
