import { LevelSnapshot, StockChange, StockMovementKind } from "../../modules/partner/stock"
import { MovementInput } from "./steps/record-stock-movements"

/** Arma los movimientos del historial a partir de los cambios aplicados. */
export function buildMovements(
  changes: StockChange[],
  after: LevelSnapshot[],
  kindFor: (change: StockChange) => StockMovementKind,
  meta: { reference?: string | null; note?: string | null; actor_id?: string | null }
): MovementInput[] {
  return changes.map((c) => ({
    inventory_item_id: c.inventory_item_id,
    stock_location_id: c.location_id,
    kind: kindFor(c),
    quantity_delta: c.delta,
    quantity_after:
      after.find((l) => l.inventory_item_id === c.inventory_item_id && l.location_id === c.location_id)
        ?.stocked_quantity ?? 0,
    reference: meta.reference ?? null,
    note: meta.note ?? null,
    actor_id: meta.actor_id ?? null,
  }))
}
