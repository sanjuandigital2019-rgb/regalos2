import { Modules } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { LevelSnapshot, StockChange } from "../../../modules/partner/stock"

type Compensation = {
  changes: StockChange[]
  created_level_ids: string[]
}

/**
 * Aplica los cambios en el modulo de inventario de Medusa. Si un punto no
 * tenia el item, crea el nivel. Devuelve el stock resultante.
 */
export const applyStockChangesStep = createStep(
  "apply-stock-changes",
  async (input: { changes: StockChange[] }, { container }) => {
    const inventoryService = container.resolve(Modules.INVENTORY)

    const createdLevelIds: string[] = []
    const pairs = [
      ...new Map(input.changes.map((c) => [`${c.inventory_item_id}|${c.location_id}`, c])).values(),
    ]
    for (const pair of pairs) {
      const existing = await inventoryService.listInventoryLevels(
        { inventory_item_id: pair.inventory_item_id, location_id: pair.location_id },
        { select: ["id"] }
      )
      if (!existing.length) {
        const created = await inventoryService.createInventoryLevels({
          inventory_item_id: pair.inventory_item_id,
          location_id: pair.location_id,
          stocked_quantity: 0,
        })
        createdLevelIds.push(created.id)
      }
    }

    const updated = await inventoryService.adjustInventory(
      input.changes.map((c) => ({
        inventoryItemId: c.inventory_item_id,
        locationId: c.location_id,
        adjustment: c.delta,
      }))
    )

    const after: LevelSnapshot[] = updated.map((l) => ({
      inventory_item_id: l.inventory_item_id,
      location_id: l.location_id,
      stocked_quantity: Number(l.stocked_quantity),
      reserved_quantity: Number(l.reserved_quantity),
    }))
    const compensation: Compensation = { changes: input.changes, created_level_ids: createdLevelIds }
    return new StepResponse(after, compensation)
  },
  async (compensation, { container }) => {
    if (!compensation) {
      return
    }
    const inventoryService = container.resolve(Modules.INVENTORY)
    await inventoryService.adjustInventory(
      compensation.changes.map((c) => ({
        inventoryItemId: c.inventory_item_id,
        locationId: c.location_id,
        adjustment: -c.delta,
      }))
    )
    if (compensation.created_level_ids.length) {
      await inventoryService.deleteInventoryLevels(compensation.created_level_ids)
    }
  }
)
