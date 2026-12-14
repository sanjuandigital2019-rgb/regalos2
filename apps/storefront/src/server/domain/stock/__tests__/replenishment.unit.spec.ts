import { computeReplenishment, crossedBelowMinimum, resolveThreshold, Threshold } from "../replenishment"
import { LevelSnapshot } from "../types"

const levels: LevelSnapshot[] = [
  { inventory_item_id: "choco", location_id: "centro", stocked_quantity: 10, reserved_quantity: 0 },
  { inventory_item_id: "choco", location_id: "norte", stocked_quantity: 5, reserved_quantity: 2 },
  { inventory_item_id: "vino", location_id: "sur", stocked_quantity: 1, reserved_quantity: 0 },
]

const thresholds: Threshold[] = [
  { inventory_item_id: "choco", location_id: null, min_quantity: 4, target_quantity: 12 },
  { inventory_item_id: "choco", location_id: "centro", min_quantity: 12, target_quantity: 20 },
  { inventory_item_id: "vino", location_id: null, min_quantity: 2, target_quantity: 6 },
]

describe("resolveThreshold", () => {
  it("prioriza el umbral del punto sobre el general", () => {
    expect(resolveThreshold(thresholds, "choco", "centro")?.min_quantity).toBe(12)
    expect(resolveThreshold(thresholds, "choco", "sur")?.min_quantity).toBe(4)
    expect(resolveThreshold(thresholds, "taza", "sur")).toBeNull()
  })
})

describe("computeReplenishment", () => {
  it("lista lo que esta debajo del minimo con la cantidad para llegar al objetivo", () => {
    const lines = computeReplenishment(levels, thresholds, ["centro", "norte", "sur"])

    // Ordenado por cuanto falta para el minimo: lo mas urgente primero
    expect(lines).toEqual([
      // Sur no tiene chocolate cargado: 0 contra un minimo de 4
      {
        inventory_item_id: "choco",
        location_id: "sur",
        available: 0,
        min_quantity: 4,
        target_quantity: 12,
        suggested: 12,
      },
      {
        inventory_item_id: "choco",
        location_id: "centro",
        available: 10,
        min_quantity: 12,
        target_quantity: 20,
        suggested: 10,
      },
      {
        inventory_item_id: "vino",
        location_id: "centro",
        available: 0,
        min_quantity: 2,
        target_quantity: 6,
        suggested: 6,
      },
      {
        inventory_item_id: "vino",
        location_id: "norte",
        available: 0,
        min_quantity: 2,
        target_quantity: 6,
        suggested: 6,
      },
      // Norte: 5 en stock menos 2 reservados = 3 disponibles
      {
        inventory_item_id: "choco",
        location_id: "norte",
        available: 3,
        min_quantity: 4,
        target_quantity: 12,
        suggested: 9,
      },
      {
        inventory_item_id: "vino",
        location_id: "sur",
        available: 1,
        min_quantity: 2,
        target_quantity: 6,
        suggested: 5,
      },
    ])
  })

  it("ignora umbrales con minimo cero", () => {
    expect(
      computeReplenishment(
        levels,
        [{ inventory_item_id: "vino", location_id: null, min_quantity: 0, target_quantity: 5 }],
        ["sur"]
      )
    ).toEqual([])
  })
})

describe("crossedBelowMinimum", () => {
  it("solo avisa cuando el stock cruza el minimo hacia abajo", () => {
    expect(crossedBelowMinimum(5, 3, 4)).toBe(true)
    expect(crossedBelowMinimum(3, 2, 4)).toBe(false)
    expect(crossedBelowMinimum(5, 4, 4)).toBe(false)
    expect(crossedBelowMinimum(5, 0, 0)).toBe(false)
  })
})
