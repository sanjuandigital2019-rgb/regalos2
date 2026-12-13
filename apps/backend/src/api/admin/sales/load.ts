import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { SALES_PERIODS, SalesOrder, SalesReport, summarizeSales } from "../../../lib/sales-report"

/** Periodo pedido (7, 30 o 90 dias); cualquier otro valor usa 30 */
export const periodOf = (value: unknown) => {
  const days = Number(value)
  return (SALES_PERIODS as readonly number[]).includes(days) ? days : 30
}

export async function loadSalesReport(container: MedusaContainer, days: number): Promise<SalesReport> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const since = new Date(Date.now() - days * 86_400_000)
  const { data } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "created_at",
      "canceled_at",
      "status",
      "total",
      "items.product_title",
      "items.title",
      "items.quantity",
      "items.total",
    ],
    filters: { created_at: { $gte: since } },
    pagination: { take: 5000 },
  })
  return summarizeSales(data as unknown as SalesOrder[], days)
}
