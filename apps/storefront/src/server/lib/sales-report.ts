import { llmComplete } from "./llm"

/**
 * Reporte de ventas del admin, armado con los pedidos reales. Los pedidos
 * cancelados no suman. Los montos estan en pesos (unidades mayores).
 */

export const SALES_PERIODS = [7, 30, 90] as const
export type SalesPeriod = (typeof SALES_PERIODS)[number]

export type SalesOrder = {
  id: string
  created_at: string | Date
  canceled_at?: string | Date | null
  status?: string | null
  total: number | string | null
  items?:
    | {
        product_title?: string | null
        title?: string | null
        quantity: number | string
        total?: number | string | null
      }[]
    | null
}

export type SalesReport = {
  days: number
  from: string
  to: string
  orders: number
  revenue: number
  average_ticket: number
  by_day: { date: string; orders: number; revenue: number }[]
  top_products: { title: string; quantity: number; revenue: number }[]
}

const n = (v: unknown) => {
  const x = Number(v)
  return Number.isFinite(x) ? x : 0
}
const round = (v: number) => Math.round(v * 100) / 100

/** Fecha local de Argentina (UTC-3, sin horario de verano) en formato AAAA-MM-DD */
export const arDate = (d: Date) => new Date(d.getTime() - 3 * 3_600_000).toISOString().slice(0, 10)

export function summarizeSales(orders: SalesOrder[], days: number, now = new Date()): SalesReport {
  const valid = orders.filter((o) => !o.canceled_at && o.status !== "canceled")
  const byDay = new Map<string, { orders: number; revenue: number }>()
  for (let i = days - 1; i >= 0; i--) {
    byDay.set(arDate(new Date(now.getTime() - i * 86_400_000)), { orders: 0, revenue: 0 })
  }
  const products = new Map<string, { quantity: number; revenue: number }>()
  let revenue = 0
  for (const o of valid) {
    const total = n(o.total)
    revenue += total
    const day = byDay.get(arDate(new Date(o.created_at)))
    if (day) {
      day.orders += 1
      day.revenue += total
    }
    for (const item of o.items ?? []) {
      const title = item.product_title || item.title || "Sin nombre"
      const p = products.get(title) ?? { quantity: 0, revenue: 0 }
      p.quantity += n(item.quantity)
      p.revenue += n(item.total)
      products.set(title, p)
    }
  }
  const dates = Array.from(byDay.keys())
  return {
    days,
    from: dates[0],
    to: dates[dates.length - 1],
    orders: valid.length,
    revenue: round(revenue),
    average_ticket: valid.length ? round(revenue / valid.length) : 0,
    by_day: Array.from(byDay, ([date, v]) => ({ date, orders: v.orders, revenue: round(v.revenue) })),
    top_products: Array.from(products, ([title, v]) => ({ title, quantity: v.quantity, revenue: round(v.revenue) }))
      .sort((a, b) => b.revenue - a.revenue || b.quantity - a.quantity)
      .slice(0, 10),
  }
}

export const SALES_SYSTEM = [
  "Sos analista de ventas de RegalarIA, una tienda de regalos con entrega en el día en CABA.",
  "Te paso un resumen de ventas reales en JSON. Escribí en español rioplatense, con voseo, para los dueños.",
  "Hacé 3 a 5 viñetas cortas: cómo vienen las ventas, qué productos tiran, qué días se vende más y una sugerencia concreta.",
  "Usá solo los datos que te paso. No inventes números ni causas. Si hay pocos pedidos, decilo y no saques conclusiones fuertes.",
].join(" ")

/** Pide a la IA un resumen breve del reporte. Solo recibe agregados, nunca datos de clientes. */
export async function salesSummary(report: SalesReport): Promise<string> {
  const result = await llmComplete({
    system: SALES_SYSTEM,
    messages: [{ role: "user", content: JSON.stringify(report) }],
    maxTokens: 700,
  })
  return result.refused ? "" : result.text.trim()
}
