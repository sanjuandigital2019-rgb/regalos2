import Link from "next/link"

import { salesReport } from "@server/admin/settings"
import { db } from "@server/db"
import { SALES_PERIODS } from "@server/lib/sales-report"
import { ActionForm } from "../../_components/action-form"
import { staffPage } from "../../_components/guard"
import { Card, day, Empty, money, PageTitle } from "../../_components/ui"
import { summarizeSales } from "../../actions"

export default async function SalesPage({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
  await staffPage()
  const asked = Number((await searchParams).dias)
  const days = (SALES_PERIODS as readonly number[]).includes(asked) ? asked : 30
  const r = await salesReport(db(), days)
  const max = Math.max(1, ...r.by_day.map((d) => d.revenue))
  return (
    <>
      <PageTitle title="Ventas">
        <div className="flex gap-2">
          {SALES_PERIODS.map((p) => (
            <Link key={p} href={`/admin/ventas?dias=${p}`} className={p === days ? "adm-btn" : "adm-btn-light"}>
              {p} días
            </Link>
          ))}
        </div>
      </PageTitle>
      <div className="mb-6 grid gap-4 small:grid-cols-3">
        {[
          ["Vendido", money(r.revenue)],
          ["Pedidos", String(r.orders)],
          ["Ticket promedio", money(r.average_ticket)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-large border border-grey-20 bg-white p-5">
            <p className="text-sm text-grey-50">{label}</p>
            <p className="mt-1 text-2xl font-semibold text-grey-90">{value}</p>
          </div>
        ))}
      </div>
      <Card title="Por día">
        {r.orders === 0 ? (
          <Empty>No hay ventas en este período.</Empty>
        ) : (
          <div className="flex h-40 items-end gap-[2px]" role="img" aria-label="Ventas por día">
            {r.by_day.map((d) => (
              <div
                key={d.date}
                title={`${day(d.date)}: ${money(d.revenue)} (${d.orders} pedidos)`}
                className="flex-1 rounded-t-sm bg-[#5B2333]"
                style={{ height: `${Math.max(2, (d.revenue / max) * 100)}%`, opacity: d.revenue ? 1 : 0.15 }}
              />
            ))}
          </div>
        )}
        <p className="mt-2 text-xs text-grey-50">
          Del {day(r.from)} al {day(r.to)}. Los pedidos devueltos no suman; las devoluciones parciales se restan.
        </p>
      </Card>
      <Card title="Productos que más venden">
        {r.top_products.length === 0 ? (
          <Empty>Sin datos todavía.</Empty>
        ) : (
          <table className="adm-table">
            <thead>
              <tr>
                <th>Producto</th>
                <th>Unidades</th>
                <th>Vendido</th>
              </tr>
            </thead>
            <tbody>
              {r.top_products.map((p) => (
                <tr key={p.title}>
                  <td>{p.title}</td>
                  <td>{p.quantity}</td>
                  <td>{money(p.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      <Card title="Resumen con IA">
        <p className="mb-3 text-sm text-grey-60">La IA recibe solo los totales de arriba, nunca datos de clientes.</p>
        <ActionForm action={summarizeSales} submit="Pedir resumen">
          <input type="hidden" name="days" value={days} />
        </ActionForm>
      </Card>
    </>
  )
}
