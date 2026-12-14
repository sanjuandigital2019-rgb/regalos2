import { LevelSnapshot, QuantityMode, StockChange, StockPlan } from "./types"

const key = (itemId: string, locationId: string) => `${itemId}|${locationId}`

const units = (n: number, singular: string, plural: string) => `${n} ${n === 1 ? singular : plural}`

export function indexLevels(levels: LevelSnapshot[]): Map<string, LevelSnapshot> {
  return new Map(levels.map((l) => [key(l.inventory_item_id, l.location_id), l]))
}

function current(levels: Map<string, LevelSnapshot>, itemId: string, locationId: string): LevelSnapshot {
  return (
    levels.get(key(itemId, locationId)) ?? {
      inventory_item_id: itemId,
      location_id: locationId,
      stocked_quantity: 0,
      reserved_quantity: 0,
    }
  )
}

/**
 * Valida que ningun cambio deje el stock por debajo de lo reservado por
 * pedidos en curso (ni por debajo de cero). Acumula cambios repetidos.
 */
export function validateChanges(
  levels: LevelSnapshot[],
  changes: StockChange[],
  describe: (itemId: string) => string = (id) => id
): string[] {
  const index = indexLevels(levels)
  const totals = new Map<string, number>()
  for (const c of changes) {
    const k = key(c.inventory_item_id, c.location_id)
    totals.set(k, (totals.get(k) ?? 0) + c.delta)
  }

  const errors: string[] = []
  for (const [k, delta] of totals) {
    const [itemId, locationId] = k.split("|")
    const level = current(index, itemId, locationId)
    const after = level.stocked_quantity + delta
    if (after < 0) {
      errors.push(`${describe(itemId)}: el stock no puede quedar negativo (quedaría en ${after}).`)
    } else if (after < level.reserved_quantity) {
      errors.push(
        `${describe(itemId)}: hay ${units(
          level.reserved_quantity,
          "unidad reservada",
          "unidades reservadas"
        )} por pedidos; el stock no puede bajar a ${after}.`
      )
    }
  }
  return errors
}

/**
 * Convierte cantidades cargadas por el usuario en cambios de stock.
 * "set" fija la cantidad final; "add" suma (o resta, si es negativa).
 */
export function planAdjustment(
  levels: LevelSnapshot[],
  items: { inventory_item_id: string; location_id: string; mode: QuantityMode; quantity: number }[],
  describe?: (itemId: string) => string
): StockPlan {
  const index = indexLevels(levels)
  const errors: string[] = []
  const changes: StockChange[] = []

  for (const item of items) {
    if (!Number.isInteger(item.quantity) || (item.mode === "set" && item.quantity < 0)) {
      errors.push(
        `${describe ? describe(item.inventory_item_id) : item.inventory_item_id}: cantidad inválida (${item.quantity}).`
      )
      continue
    }
    const level = current(index, item.inventory_item_id, item.location_id)
    const delta = item.mode === "set" ? item.quantity - level.stocked_quantity : item.quantity
    if (delta !== 0) {
      changes.push({ inventory_item_id: item.inventory_item_id, location_id: item.location_id, delta })
    }
  }

  return { changes, errors: [...errors, ...validateChanges(levels, changes, describe)] }
}

/**
 * Transfiere unidades disponibles (no reservadas) de un punto a otro.
 */
export function planTransfer(
  levels: LevelSnapshot[],
  fromLocationId: string,
  toLocationId: string,
  items: { inventory_item_id: string; quantity: number }[],
  describe: (itemId: string) => string = (id) => id
): StockPlan {
  if (fromLocationId === toLocationId) {
    return { changes: [], errors: ["El punto de origen y el de destino tienen que ser distintos."] }
  }
  const index = indexLevels(levels)
  const errors: string[] = []
  const changes: StockChange[] = []

  for (const item of items) {
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      errors.push(`${describe(item.inventory_item_id)}: la cantidad a transferir tiene que ser mayor a cero.`)
      continue
    }
    const source = current(index, item.inventory_item_id, fromLocationId)
    const available = source.stocked_quantity - source.reserved_quantity
    if (item.quantity > available) {
      errors.push(
        `${describe(item.inventory_item_id)}: hay ${units(
          available,
          "disponible",
          "disponibles"
        )} en el origen y se quieren transferir ${item.quantity}.`
      )
      continue
    }
    changes.push(
      { inventory_item_id: item.inventory_item_id, location_id: fromLocationId, delta: -item.quantity },
      { inventory_item_id: item.inventory_item_id, location_id: toLocationId, delta: item.quantity }
    )
  }
  return { changes, errors }
}
