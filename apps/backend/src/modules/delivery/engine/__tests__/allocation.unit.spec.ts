import { allocate } from "../allocation"
import { buildPoints, buildRate, CHOCOLATE, PALERMO, SUNDAY, TUESDAY, VINO } from "./fixtures"

const afternoon = { starts_at: "14:00", ends_at: "17:00" }

describe("allocate", () => {
  it("elige el punto mas cercano que tiene todo el pedido", () => {
    const result = allocate(
      buildPoints(),
      { items: [{ id: CHOCOLATE, quantity: 3 }], destination: PALERMO, date: TUESDAY, window: afternoon },
      buildRate()
    )

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.split).toBe(false)
    expect(result.assignments).toHaveLength(1)
    expect(result.assignments[0].point_id).toBe("sloc_norte")
    expect(result.assignments[0].items).toEqual([{ id: CHOCOLATE, quantity: 3 }])
  })

  it("pasa al siguiente punto cuando el mas cercano no alcanza", () => {
    const result = allocate(
      buildPoints(),
      { items: [{ id: CHOCOLATE, quantity: 7 }], destination: PALERMO, date: TUESDAY, window: afternoon },
      buildRate()
    )

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.assignments[0].point_id).toBe("sloc_centro")
    const norte = result.rejections.find((r) => r.point_id === "sloc_norte")
    expect(norte?.reasons).toEqual(["missing_stock"])
    expect(norte?.missing).toEqual([{ id: CHOCOLATE, needed: 7, available: 5 }])
  })

  it("suma cantidades repetidas del mismo producto (cajas con varios iguales)", () => {
    const result = allocate(
      buildPoints(),
      {
        items: [
          { id: CHOCOLATE, quantity: 3 },
          { id: CHOCOLATE, quantity: 3 },
        ],
        destination: PALERMO,
        date: TUESDAY,
        window: afternoon,
      },
      buildRate()
    )

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.assignments[0].point_id).toBe("sloc_centro")
    expect(result.assignments[0].items).toEqual([{ id: CHOCOLATE, quantity: 6 }])
  })

  it("sin division permitida, falla por stock si ningun punto tiene todo", () => {
    const result = allocate(
      buildPoints(),
      { items: [{ id: CHOCOLATE, quantity: 12 }], destination: PALERMO, date: TUESDAY, window: afternoon },
      buildRate()
    )

    expect(result).toMatchObject({ ok: false, reason: "no_stock" })
  })

  it("con division permitida, reparte entre dos puntos y el mas cercano aporta lo que puede", () => {
    const result = allocate(
      buildPoints(),
      { items: [{ id: CHOCOLATE, quantity: 12 }], destination: PALERMO, date: TUESDAY, window: afternoon },
      buildRate(),
      { allowSplit: true }
    )

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.split).toBe(true)
    expect(result.assignments.map((a) => [a.point_id, a.items])).toEqual([
      ["sloc_norte", [{ id: CHOCOLATE, quantity: 5 }]],
      ["sloc_centro", [{ id: CHOCOLATE, quantity: 7 }]],
    ])
  })

  it("descarta puntos cerrados ese dia: el domingo solo abre Punto Norte", () => {
    const result = allocate(
      buildPoints(),
      { items: [{ id: VINO, quantity: 1 }], destination: PALERMO, date: SUNDAY, window: afternoon },
      buildRate()
    )

    expect(result).toMatchObject({ ok: false, reason: "no_stock" })
    if (result.ok) return
    const reasons = Object.fromEntries(result.rejections.map((r) => [r.point_id, r.reasons]))
    expect(reasons.sloc_centro).toContain("closed")
    expect(reasons.sloc_sur).toContain("closed")
    expect(reasons.sloc_norte).toEqual(["missing_stock"])
  })

  it("descarta un punto que cierra antes de poder llegar dentro de la franja", () => {
    const result = allocate(
      buildPoints(),
      {
        items: [{ id: VINO, quantity: 1 }],
        destination: PALERMO,
        date: TUESDAY,
        window: { starts_at: "19:00", ends_at: "21:00" },
      },
      buildRate()
    )

    // Sur cierra 18:00 y la mensajeria no llega a Palermo para las 19:00; Centro si
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.assignments[0].point_id).toBe("sloc_centro")
    expect(result.rejections.find((r) => r.point_id === "sloc_sur")?.reasons).toEqual(["closed"])
  })

  it("respeta el horario actual: no ofrece una franja de hoy que ya no se llega a preparar", () => {
    const request = {
      items: [{ id: CHOCOLATE, quantity: 1 }],
      destination: PALERMO,
      date: TUESDAY,
      window: { starts_at: "14:00", ends_at: "15:00" },
      now: { date: TUESDAY, time: "14:50" },
    }

    expect(allocate(buildPoints(), request, buildRate())).toMatchObject({
      ok: false,
      reason: "no_point_available",
    })
  })

  it("descarta puntos sin capacidad de preparacion en la franja", () => {
    const points = buildPoints()
    points[1].orders_in_window = 10

    const result = allocate(
      points,
      { items: [{ id: CHOCOLATE, quantity: 1 }], destination: PALERMO, date: TUESDAY, window: afternoon },
      buildRate()
    )

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.assignments[0].point_id).toBe("sloc_centro")
    expect(result.rejections.find((r) => r.point_id === "sloc_norte")?.reasons).toEqual([
      "no_capacity",
    ])
  })

  it("descarta puntos fuera del radio de entrega", () => {
    const rate = { ...buildRate(), max_distance_km: 5 }

    const result = allocate(
      buildPoints(),
      { items: [{ id: CHOCOLATE, quantity: 1 }], destination: PALERMO, date: TUESDAY, window: afternoon },
      rate
    )

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.assignments[0].point_id).toBe("sloc_norte")
    expect(result.rejections.find((r) => r.point_id === "sloc_sur")?.reasons).toContain(
      "out_of_range"
    )
  })

  it("rechaza fechas pasadas y pedidos invalidos", () => {
    const base = {
      items: [{ id: CHOCOLATE, quantity: 1 }],
      destination: PALERMO,
      date: TUESDAY,
      window: afternoon,
    }

    expect(
      allocate(buildPoints(), { ...base, now: { date: "2026-10-21", time: "10:00" } }, buildRate())
    ).toMatchObject({ ok: false, reason: "past_date" })
    expect(allocate(buildPoints(), { ...base, items: [] }, buildRate())).toMatchObject({
      ok: false,
      reason: "invalid_request",
    })
    expect(
      allocate(
        buildPoints(),
        { ...base, window: { starts_at: "17:00", ends_at: "14:00" } },
        buildRate()
      )
    ).toMatchObject({ ok: false, reason: "invalid_request" })
  })

  it("informa el tramo de retiro para que la mensajeria llegue dentro de la franja", () => {
    const result = allocate(
      buildPoints(),
      { items: [{ id: CHOCOLATE, quantity: 1 }], destination: PALERMO, date: TUESDAY, window: afternoon },
      buildRate()
    )

    expect(result.ok).toBe(true)
    if (!result.ok) return
    const [a] = result.assignments
    expect(a.travel_minutes).toBeGreaterThan(0)
    expect(a.pickup_from <= a.pickup_until).toBe(true)
    expect(a.pickup_until <= "17:00").toBe(true)
  })
})
