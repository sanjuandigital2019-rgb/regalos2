import { addDays, deliveryChoiceProblem, readDeliveryChoice } from "../delivery-choice"

const ctx = {
  today: "2026-12-10",
  now: "14:30",
  windows: [
    { starts_at: "09:00", ends_at: "13:00" },
    { starts_at: "13:00", ends_at: "17:00" },
    { starts_at: "17:00", ends_at: "21:00" },
  ],
}

describe("deliveryChoiceProblem", () => {
  it("acepta sin fecha ni franja (lo antes posible)", () => {
    expect(deliveryChoiceProblem({}, ctx)).toBeNull()
    expect(deliveryChoiceProblem({ delivery_date: null, delivery_window: null }, ctx)).toBeNull()
  })

  it("acepta una fecha futura con una franja existente", () => {
    expect(
      deliveryChoiceProblem(
        { delivery_date: "2026-12-24", delivery_window: { starts_at: "09:00", ends_at: "13:00" } },
        ctx
      )
    ).toBeNull()
  })

  it("rechaza fechas pasadas, mal escritas o muy lejanas", () => {
    expect(deliveryChoiceProblem({ delivery_date: "2026-12-09" }, ctx)).toContain("ya pasó")
    expect(deliveryChoiceProblem({ delivery_date: "2026-02-30" }, ctx)).toContain("no es válida")
    expect(deliveryChoiceProblem({ delivery_date: "mañana" }, ctx)).toContain("no es válida")
    expect(deliveryChoiceProblem({ delivery_date: 20261224 }, ctx)).toContain("no es válida")
    expect(deliveryChoiceProblem({ delivery_date: addDays(ctx.today, 91) }, ctx)).toContain("90 días")
  })

  it("rechaza franjas inventadas", () => {
    expect(deliveryChoiceProblem({ delivery_window: { starts_at: "03:00", ends_at: "04:00" } }, ctx)).toContain(
      "no está disponible"
    )
    expect(deliveryChoiceProblem({ delivery_window: "09:00-13:00" }, ctx)).toContain("no está disponible")
  })

  it("rechaza una franja de hoy que ya termino, pero no la de otro dia", () => {
    const morning = { starts_at: "09:00", ends_at: "13:00" }
    expect(deliveryChoiceProblem({ delivery_date: "2026-12-10", delivery_window: morning }, ctx)).toContain("terminó")
    expect(deliveryChoiceProblem({ delivery_window: morning }, ctx)).toContain("terminó")
    expect(deliveryChoiceProblem({ delivery_date: "2026-12-11", delivery_window: morning }, ctx)).toBeNull()
    // La que esta en curso sigue valiendo
    expect(
      deliveryChoiceProblem(
        { delivery_date: "2026-12-10", delivery_window: { starts_at: "13:00", ends_at: "17:00" } },
        ctx
      )
    ).toBeNull()
  })

  it("limita las instrucciones", () => {
    expect(deliveryChoiceProblem({ delivery_instructions: "Timbre 4B" }, ctx)).toBeNull()
    expect(deliveryChoiceProblem({ delivery_instructions: "x".repeat(301) }, ctx)).toContain("300")
    expect(deliveryChoiceProblem({ delivery_instructions: { a: 1 } }, ctx)).toContain("no son válidas")
  })
})

describe("readDeliveryChoice", () => {
  it("lee lo elegido y descarta lo que no tiene forma", () => {
    expect(
      readDeliveryChoice({ delivery_date: "2026-12-24", delivery_window: { starts_at: "09:00", ends_at: "13:00" } })
    ).toEqual({ date: "2026-12-24", window: { starts_at: "09:00", ends_at: "13:00" }, instructions: null })
    expect(readDeliveryChoice(null)).toEqual({ date: null, window: null, instructions: null })
  })
})
