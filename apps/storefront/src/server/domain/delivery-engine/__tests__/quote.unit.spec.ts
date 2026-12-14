import { allocate } from "../allocation"
import { findNextWindow, planDelivery } from "../plan"
import { quoteDelivery, slotFactor } from "../quote"
import { Assignment } from "../types"
import { buildPoints, buildRate, CHOCOLATE, PALERMO, SUNDAY, TUESDAY } from "./fixtures"

const assignment = (overrides: Partial<Assignment> = {}): Assignment => ({
  point_id: "sloc_centro",
  name: "Punto Centro",
  items: [{ id: CHOCOLATE, quantity: 1 }],
  distance_km: 6,
  travel_minutes: 15,
  pickup_from: "13:45",
  pickup_until: "16:45",
  load_ratio: 0.1,
  ...overrides,
})

describe("quoteDelivery", () => {
  it("aplica la formula base: (base + km x por km), redondeada a 10", () => {
    const quote = quoteDelivery(buildRate(), [assignment()], TUESDAY, "14:00")

    // 1500 + 6 x 400 = 3900
    expect(quote).toMatchObject({
      currency_code: "ars",
      distance_amount: 2400,
      slot_factor: 1,
      demand_factor: 1,
      total: 3900,
    })
  })

  it("aplica el factor de domingo del ejemplo del presupuesto", () => {
    const quote = quoteDelivery(buildRate(), [assignment()], SUNDAY, "14:00")

    // 3900 x 1,3 = 5070
    expect(quote).toMatchObject({ slot_factor: 1.3, slot_label: "Domingo", total: 5070 })
  })

  it("usa el mayor factor de franja cuando aplican varios, sin acumularlos", () => {
    expect(slotFactor(buildRate(), SUNDAY, "20:30")).toEqual({ factor: 1.3, label: "Domingo" })
    expect(slotFactor(buildRate(), "2026-12-25", "20:30")).toEqual({
      factor: 1.4,
      label: "Feriado",
    })
    expect(slotFactor(buildRate(), TUESDAY, "20:00")).toEqual({ factor: 1.2, label: "Noche" })
    expect(slotFactor(buildRate(), TUESDAY, "19:59")).toEqual({ factor: 1, label: null })
  })

  it("sube por demanda cuando la franja supera el umbral de ocupacion", () => {
    const quote = quoteDelivery(buildRate(), [assignment({ load_ratio: 0.8 })], TUESDAY, "14:00")

    // 3900 x 1,2 = 4680
    expect(quote).toMatchObject({ demand_factor: 1.2, total: 4680 })
  })

  it("en pedidos divididos cotiza el tramo mas largo y suma el recargo", () => {
    const quote = quoteDelivery(
      buildRate(),
      [assignment({ distance_km: 4 }), assignment({ point_id: "sloc_norte", distance_km: 6 })],
      TUESDAY,
      "14:00"
    )

    // 3900 + 1000
    expect(quote).toMatchObject({ distance_km: 6, split_surcharge_amount: 1000, total: 4900 })
  })

  it("redondea hacia arriba al multiplo configurado", () => {
    const quote = quoteDelivery(buildRate(), [assignment({ distance_km: 6.01 })], TUESDAY, "14:00")

    // 1500 + 2404 = 3904 -> 3910
    expect(quote.total).toBe(3910)
  })
})

describe("planDelivery", () => {
  it("asigna y cotiza en un paso, con la distancia del punto elegido", () => {
    const rate = buildRate()
    const request = {
      items: [{ id: CHOCOLATE, quantity: 2 }],
      destination: PALERMO,
      date: TUESDAY,
      window: { starts_at: "14:00", ends_at: "17:00" },
    }
    const plan = planDelivery(buildPoints(), request, rate)
    const allocation = allocate(buildPoints(), request, rate)

    expect(plan.allocation).toEqual(allocation)
    expect(plan.quote).not.toBeNull()
    if (!allocation.ok) return
    const km = allocation.assignments[0].distance_km
    expect(plan.quote!.distance_km).toBe(km)
    expect(plan.quote!.total).toBe(Math.ceil((1500 + Math.round(km * 400 * 100) / 100) / 10) * 10)
  })

  it("no cotiza si no hay punto posible", () => {
    const plan = planDelivery(
      buildPoints(),
      {
        items: [{ id: CHOCOLATE, quantity: 50 }],
        destination: PALERMO,
        date: TUESDAY,
        window: { starts_at: "14:00", ends_at: "17:00" },
      },
      buildRate()
    )

    expect(plan.quote).toBeNull()
  })
})

describe("findNextWindow", () => {
  const windows = [
    { starts_at: "10:00", ends_at: "13:00" },
    { starts_at: "14:00", ends_at: "17:00" },
    { starts_at: "18:00", ends_at: "21:00" },
  ]

  it("ofrece la proxima franja del mismo dia cuando la pedida esta llena", () => {
    const pointsFor = (_date: string, window: { starts_at: string }) => {
      const points = buildPoints()
      if (window.starts_at === "14:00") {
        points.forEach((p) => (p.orders_in_window = p.prep_capacity_per_window))
      }
      return points
    }

    const next = findNextWindow(
      pointsFor,
      {
        items: [{ id: CHOCOLATE, quantity: 1 }],
        destination: PALERMO,
        date: TUESDAY,
        window: { starts_at: "14:00", ends_at: "17:00" },
      },
      buildRate(),
      windows
    )

    expect(next).toMatchObject({ date: TUESDAY, window: { starts_at: "18:00" } })
    expect(next?.quote).not.toBeNull()
  })

  it("pasa al dia siguiente si no queda franja posible hoy", () => {
    const pointsFor = (date: string) => {
      const points = buildPoints()
      if (date === TUESDAY) {
        points.forEach((p) => (p.orders_in_window = p.prep_capacity_per_window))
      }
      return points
    }

    const next = findNextWindow(
      pointsFor,
      {
        items: [{ id: CHOCOLATE, quantity: 1 }],
        destination: PALERMO,
        date: TUESDAY,
        window: { starts_at: "14:00", ends_at: "17:00" },
      },
      buildRate(),
      windows
    )

    expect(next).toMatchObject({ date: "2026-10-21", window: { starts_at: "10:00" } })
  })
})
