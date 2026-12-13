import { BoxDraft, BoxRules, validateBox } from "../box"

const medium: BoxRules = {
  code: "M",
  name: "Mediana",
  max_items: 3,
  max_extras: 2,
  max_message_length: 120,
  box_price: 2500,
}

const draft = (overrides: Partial<BoxDraft> = {}): BoxDraft => ({
  size: medium,
  lines: [
    { variant_id: "var_choco", title: "Chocolate Premium", kind: "product", quantity: 2, unit_price: 4500 },
    { variant_id: "var_vela", title: "Vela aromatica", kind: "product", quantity: 1, unit_price: 6000 },
    { variant_id: "var_tarjeta", title: "Tarjeta", kind: "card", quantity: 1, unit_price: 800 },
  ],
  message: "Feliz cumple!",
  ...overrides,
})

describe("validateBox", () => {
  it("acepta la caja mediana del ejemplo y calcula el precio final", () => {
    const result = validateBox(draft(), { var_choco: 10, var_vela: 3, var_tarjeta: 50 })

    expect(result.valid).toBe(true)
    expect(result.totals).toEqual({
      items_count: 3,
      extras_count: 0,
      box_amount: 2500,
      products_amount: 15000,
      extras_amount: 0,
      card_amount: 800,
      total: 18300,
    })
  })

  it("rechaza mas productos que el limite del tamano", () => {
    const result = validateBox(
      draft({
        lines: [
          { variant_id: "var_choco", kind: "product", quantity: 3, unit_price: 4500 },
          { variant_id: "var_vela", kind: "product", quantity: 1, unit_price: 6000 },
        ],
        message: null,
      })
    )

    expect(result.valid).toBe(false)
    expect(result.issues.map((i) => i.code)).toEqual(["too_many_items"])
  })

  it("no cuenta extras ni tarjeta como productos, pero limita los extras", () => {
    const ok = validateBox(
      draft({
        lines: [
          ...draft().lines,
          { variant_id: "var_globo", kind: "extra", quantity: 2, unit_price: 1200 },
        ],
      })
    )
    expect(ok.valid).toBe(true)
    expect(ok.totals.total).toBe(18300 + 2400)

    const tooMany = validateBox(
      draft({
        lines: [
          ...draft().lines,
          { variant_id: "var_globo", kind: "extra", quantity: 3, unit_price: 1200 },
        ],
      })
    )
    expect(tooMany.issues.map((i) => i.code)).toEqual(["too_many_extras"])
  })

  it("valida el stock sumando lineas repetidas", () => {
    const result = validateBox(
      draft({
        lines: [
          { variant_id: "var_choco", title: "Chocolate Premium", kind: "product", quantity: 1, unit_price: 4500 },
          { variant_id: "var_choco", title: "Chocolate Premium", kind: "product", quantity: 2, unit_price: 4500 },
        ],
        message: null,
      }),
      { var_choco: 2 }
    )

    expect(result.issues).toEqual([
      {
        code: "out_of_stock",
        message: "No hay stock suficiente de Chocolate Premium.",
        variant_id: "var_choco",
      },
    ])
  })

  it("exige tarjeta para el mensaje y respeta el largo maximo", () => {
    const noCard = validateBox(
      draft({ lines: draft().lines.filter((l) => l.kind !== "card"), message: "Hola" })
    )
    expect(noCard.issues.map((i) => i.code)).toEqual(["message_without_card"])

    const long = validateBox(draft({ message: "x".repeat(121) }))
    expect(long.issues.map((i) => i.code)).toEqual(["message_too_long"])
  })

  it("rechaza cajas vacias, cantidades invalidas y mas de una tarjeta", () => {
    expect(validateBox(draft({ lines: [], message: null })).issues.map((i) => i.code)).toEqual([
      "empty",
    ])

    const invalid = validateBox(
      draft({
        lines: [{ variant_id: "var_choco", kind: "product", quantity: 1.5, unit_price: 4500 }],
        message: null,
      })
    )
    expect(invalid.issues.map((i) => i.code)).toContain("invalid_quantity")

    const twoCards = validateBox(
      draft({
        lines: [...draft().lines, { variant_id: "var_tarjeta", kind: "card", quantity: 1, unit_price: 800 }],
      })
    )
    expect(twoCards.issues.map((i) => i.code)).toEqual(["too_many_cards"])
  })
})

describe("pointsWithWholeBox", () => {
  const { boxNeeds, pointsWithWholeBox } = jest.requireActual("../box") as typeof import("../box")
  const perPoint = {
    palermo: { vino: 2, chocolate: 0, caja: 5 },
    belgrano: { vino: 0, chocolate: 3, caja: 5 },
    centro: { vino: 1, chocolate: 1, caja: 0 },
  }

  it("la suma alcanza pero ningun punto tiene todo", () => {
    const needed = boxNeeds([{ variant_id: "vino", quantity: 1 }, { variant_id: "chocolate", quantity: 1 }], "caja")
    expect(pointsWithWholeBox(needed, perPoint)).toEqual([])
  })

  it("encuentra el punto que tiene todo, contando la caja", () => {
    const needed = boxNeeds([{ variant_id: "vino", quantity: 1 }, { variant_id: "chocolate", quantity: 1 }])
    expect(pointsWithWholeBox(needed, perPoint)).toEqual(["centro"])
    expect(pointsWithWholeBox(boxNeeds([{ variant_id: "vino", quantity: 2 }], "caja"), perPoint)).toEqual(["palermo"])
  })

  it("lo que no controla stock no limita", () => {
    const needed = boxNeeds([{ variant_id: "tarjeta", quantity: 1 }, { variant_id: "chocolate", quantity: 2 }], "caja")
    expect(pointsWithWholeBox(needed, perPoint, new Set(["tarjeta"]))).toEqual(["belgrano"])
  })
})
