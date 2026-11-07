import { planAdjustment, planTransfer, validateChanges } from "../changes"
import { LevelSnapshot } from "../types"

const levels: LevelSnapshot[] = [
  { inventory_item_id: "choco", location_id: "centro", stocked_quantity: 10, reserved_quantity: 2 },
  { inventory_item_id: "choco", location_id: "norte", stocked_quantity: 5, reserved_quantity: 0 },
]

describe("planAdjustment", () => {
  it("fija la cantidad final calculando la diferencia", () => {
    const plan = planAdjustment(levels, [
      { inventory_item_id: "choco", location_id: "centro", mode: "set", quantity: 15 },
    ])
    expect(plan).toEqual({
      changes: [{ inventory_item_id: "choco", location_id: "centro", delta: 5 }],
      errors: [],
    })
  })

  it("suma o resta en modo sumar, y crea el nivel si el punto no tenia stock", () => {
    const plan = planAdjustment(levels, [
      { inventory_item_id: "choco", location_id: "norte", mode: "add", quantity: -2 },
      { inventory_item_id: "vino", location_id: "sur", mode: "add", quantity: 6 },
    ])
    expect(plan.errors).toEqual([])
    expect(plan.changes).toEqual([
      { inventory_item_id: "choco", location_id: "norte", delta: -2 },
      { inventory_item_id: "vino", location_id: "sur", delta: 6 },
    ])
  })

  it("omite los items que no cambian", () => {
    const plan = planAdjustment(levels, [
      { inventory_item_id: "choco", location_id: "norte", mode: "set", quantity: 5 },
    ])
    expect(plan.changes).toEqual([])
  })

  it("no deja bajar el stock por debajo de lo reservado ni de cero", () => {
    expect(
      planAdjustment(
        levels,
        [{ inventory_item_id: "choco", location_id: "centro", mode: "set", quantity: 1 }],
        () => "Chocolate"
      ).errors
    ).toEqual([
      "Chocolate: hay 2 unidades reservadas por pedidos; el stock no puede bajar a 1.",
    ])
    expect(
      planAdjustment(levels, [
        { inventory_item_id: "choco", location_id: "norte", mode: "add", quantity: -6 },
      ]).errors
    ).toEqual(["choco: el stock no puede quedar negativo (quedaría en -1)."])
  })

  it("rechaza cantidades no enteras o negativas al fijar", () => {
    const plan = planAdjustment(levels, [
      { inventory_item_id: "choco", location_id: "norte", mode: "set", quantity: -1 },
      { inventory_item_id: "choco", location_id: "norte", mode: "add", quantity: 1.5 },
    ])
    expect(plan.errors).toHaveLength(2)
    expect(plan.changes).toEqual([])
  })
})

describe("planTransfer", () => {
  it("resta en el origen y suma en el destino", () => {
    const plan = planTransfer(levels, "centro", "sur", [{ inventory_item_id: "choco", quantity: 4 }])
    expect(plan).toEqual({
      changes: [
        { inventory_item_id: "choco", location_id: "centro", delta: -4 },
        { inventory_item_id: "choco", location_id: "sur", delta: 4 },
      ],
      errors: [],
    })
  })

  it("solo transfiere lo disponible, sin tocar lo reservado", () => {
    const plan = planTransfer(levels, "centro", "norte", [{ inventory_item_id: "choco", quantity: 9 }], () => "Chocolate")
    expect(plan.errors).toEqual([
      "Chocolate: hay 8 disponibles en el origen y se quieren transferir 9.",
    ])
    expect(plan.changes).toEqual([])
  })

  it("rechaza origen igual a destino y cantidades no positivas", () => {
    expect(planTransfer(levels, "norte", "norte", [{ inventory_item_id: "choco", quantity: 1 }]).errors).toHaveLength(1)
    expect(planTransfer(levels, "norte", "sur", [{ inventory_item_id: "choco", quantity: 0 }]).errors).toHaveLength(1)
  })
})

describe("validateChanges", () => {
  it("acumula varios cambios sobre el mismo item y punto", () => {
    expect(
      validateChanges(levels, [
        { inventory_item_id: "choco", location_id: "norte", delta: -3 },
        { inventory_item_id: "choco", location_id: "norte", delta: -3 },
      ])
    ).toEqual(["choco: el stock no puede quedar negativo (quedaría en -1)."])
  })
})
