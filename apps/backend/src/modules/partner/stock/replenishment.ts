import { LevelSnapshot } from "./types"

export type Threshold = {
  inventory_item_id: string
  /** null = valor por defecto para todos los puntos */
  location_id: string | null
  min_quantity: number
  target_quantity: number
}

export type ReplenishmentLine = {
  inventory_item_id: string
  location_id: string
  available: number
  min_quantity: number
  target_quantity: number
  /** Unidades a reponer para llegar al objetivo */
  suggested: number
}

/** Umbral que aplica a un item en un punto: el del punto o, si no hay, el general. */
export function resolveThreshold(
  thresholds: Threshold[],
  itemId: string,
  locationId: string
): Threshold | null {
  return (
    thresholds.find((t) => t.inventory_item_id === itemId && t.location_id === locationId) ??
    thresholds.find((t) => t.inventory_item_id === itemId && t.location_id === null) ??
    null
  )
}

export const available = (level: Pick<LevelSnapshot, "stocked_quantity" | "reserved_quantity">) =>
  Math.max(0, level.stocked_quantity - level.reserved_quantity)

/**
 * Lista lo que hay que reponer: items cuyo disponible en un punto quedo por
 * debajo del minimo, con la cantidad sugerida para llegar al objetivo.
 * Un item con umbral y sin stock cargado en un punto tambien se reporta.
 */
export function computeReplenishment(
  levels: LevelSnapshot[],
  thresholds: Threshold[],
  locationIds: string[]
): ReplenishmentLine[] {
  const items = new Set(thresholds.map((t) => t.inventory_item_id))
  const lines: ReplenishmentLine[] = []

  for (const itemId of items) {
    for (const locationId of locationIds) {
      const threshold = resolveThreshold(thresholds, itemId, locationId)
      if (!threshold || threshold.min_quantity <= 0) {
        continue
      }
      const level = levels.find(
        (l) => l.inventory_item_id === itemId && l.location_id === locationId
      )
      const qty = level ? available(level) : 0
      if (qty < threshold.min_quantity) {
        const target = Math.max(threshold.target_quantity, threshold.min_quantity)
        lines.push({
          inventory_item_id: itemId,
          location_id: locationId,
          available: qty,
          min_quantity: threshold.min_quantity,
          target_quantity: target,
          suggested: target - qty,
        })
      }
    }
  }
  return lines.sort((a, b) => a.available - a.min_quantity - (b.available - b.min_quantity))
}

/** Indica si un cambio hizo que el item pase a estar por debajo del minimo. */
export function crossedBelowMinimum(before: number, after: number, min: number): boolean {
  return min > 0 && before >= min && after < min
}
