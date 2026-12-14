import Link from "next/link"

import { listOrders } from "@server/admin/orders"
import { db } from "@server/db"
import { staffPage } from "../../_components/guard"
import { dateTime, Empty, money, ORDER_STATUS_LABELS, OrderBadge, PageTitle } from "../../_components/ui"

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ estado?: string; q?: string }> }) {
  await staffPage()
  const { estado = "paid", q = "" } = await searchParams
  const rows = await listOrders(db(), { status: estado === "todos" ? undefined : estado, q })
  return (
    <>
      <PageTitle title="Pedidos" />
      <form className="mb-4 flex flex-wrap gap-2">
        <select name="estado" defaultValue={estado} className="adm-input w-auto">
          {Object.entries(ORDER_STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
          <option value="todos">Todos</option>
        </select>
        <input name="q" defaultValue={q} placeholder="Número o email" className="adm-input max-w-xs" />
        <button className="adm-btn-light">Filtrar</button>
      </form>
      <div className="overflow-x-auto rounded-large border border-grey-20 bg-white">
        {rows.length === 0 ? (
          <Empty>No hay pedidos con ese filtro.</Empty>
        ) : (
          <table className="adm-table">
            <thead>
              <tr>
                <th>Número</th>
                <th>Fecha</th>
                <th>Email</th>
                <th>Total</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id}>
                  <td>
                    <Link href={`/admin/pedidos/${o.id}`} prefetch={false} className="adm-link font-medium">
                      #{o.displayId}
                    </Link>
                  </td>
                  <td>{dateTime(o.createdAt)}</td>
                  <td>{o.email}</td>
                  <td>
                    {money(o.total)}
                    {o.refundedTotal > 0 && (
                      <span className="block text-xs text-red-700">devuelto {money(o.refundedTotal)}</span>
                    )}
                  </td>
                  <td>
                    <OrderBadge status={o.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  )
}
