import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { listPointLocations, listStockItems } from "../../../lib/stock"
import { LevelSnapshot } from "../../../modules/partner/stock"

export type StockContext = {
  levels: LevelSnapshot[]
  /** Nombre legible por item de inventario */
  item_labels: Record<string, string>
  /** Item de inventario por sku */
  sku_index: Record<string, string>
  /** Puntos aliados: stock location por id y por nombre (en minusculas) */
  locations: { id: string; name: string }[]
}

/** Estado actual del stock para planificar un ajuste, transferencia o carga. */
export const loadStockContextStep = createStep(
  "load-stock-context",
  async (input: { inventory_item_ids?: string[] }, { container }) => {
    const [locations, { items, levels }] = await Promise.all([
      listPointLocations(container),
      listStockItems(container, input.inventory_item_ids ? { ids: input.inventory_item_ids } : {}),
    ])
    const context: StockContext = {
      levels,
      item_labels: Object.fromEntries(items.map((i) => [i.id, i.sku ? `${i.title} (${i.sku})` : i.title])),
      sku_index: Object.fromEntries(items.filter((i) => i.sku).map((i) => [i.sku!, i.id])),
      locations: locations.map((l) => ({ id: l.id, name: l.name })),
    }
    return new StepResponse(context)
  }
)
