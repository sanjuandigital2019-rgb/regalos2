import { arDate, summarizeSales } from "../sales-report"

const now = new Date("2026-12-13T15:00:00Z")

describe("summarizeSales", () => {
  const orders = [
    {
      id: "a",
      created_at: "2026-12-13T12:00:00Z",
      total: 20000,
      items: [
        { product_title: "Vino", quantity: 1, total: 12000 },
        { product_title: "Chocolate", quantity: 2, total: 8000 },
      ],
    },
    {
      id: "b",
      created_at: "2026-12-12T20:00:00Z",
      total: "10000",
      items: [{ product_title: "Vino", quantity: 1, total: 10000 }],
    },
    { id: "c", created_at: "2026-12-12T20:00:00Z", total: 99999, canceled_at: "2026-12-12T21:00:00Z", items: [] },
    { id: "d", created_at: "2026-12-12T20:00:00Z", total: 99999, status: "canceled", items: [] },
  ]

  it("suma solo los pedidos no cancelados", () => {
    const r = summarizeSales(orders, 7, now)
    expect(r.orders).toBe(2)
    expect(r.revenue).toBe(30000)
    expect(r.average_ticket).toBe(15000)
  })

  it("arma un dia por cada dia del periodo, en hora argentina", () => {
    const r = summarizeSales(orders, 7, now)
    expect(r.by_day).toHaveLength(7)
    expect(r.to).toBe("2026-12-13")
    expect(r.by_day.find((d) => d.date === "2026-12-12")).toEqual({ date: "2026-12-12", orders: 1, revenue: 10000 })
  })

  it("ordena los productos por lo facturado", () => {
    const r = summarizeSales(orders, 7, now)
    expect(r.top_products[0]).toEqual({ title: "Vino", quantity: 2, revenue: 22000 })
    expect(r.top_products[1]).toEqual({ title: "Chocolate", quantity: 2, revenue: 8000 })
  })

  it("sin pedidos da cero sin dividir por cero", () => {
    const r = summarizeSales([], 30, now)
    expect(r).toMatchObject({ orders: 0, revenue: 0, average_ticket: 0 })
    expect(r.by_day).toHaveLength(30)
  })

  it("la medianoche UTC todavia es el dia anterior en Argentina", () => {
    expect(arDate(new Date("2026-12-13T02:00:00Z"))).toBe("2026-12-12")
  })
})
