import { listCustomers } from "@server/admin/orders"
import { db } from "@server/db"
import { staffPage } from "../../_components/guard"
import { dateTime, Empty, money, PageTitle } from "../../_components/ui"

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await staffPage()
  const { q = "" } = await searchParams
  const rows = await listCustomers(db(), q)
  return (
    <>
      <PageTitle title="Clientes" />
      <form className="mb-4 flex gap-2">
        <input name="q" defaultValue={q} placeholder="Nombre o email" className="adm-input max-w-sm" />
        <button className="adm-btn-light">Buscar</button>
      </form>
      <div className="overflow-x-auto rounded-large border border-grey-20 bg-white">
        {rows.length === 0 ? (
          <Empty>No hay clientes.</Empty>
        ) : (
          <table className="adm-table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Email</th>
                <th>Teléfono</th>
                <th>Compras</th>
                <th>Gastó</th>
                <th>Desde</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ customer: c, orders, spent }) => (
                <tr key={c.id}>
                  <td>{[c.firstName, c.lastName].filter(Boolean).join(" ") || "—"}</td>
                  <td>{c.email}</td>
                  <td>{c.phone ?? "—"}</td>
                  <td>{orders ?? 0}</td>
                  <td>{money(spent ?? 0)}</td>
                  <td>{dateTime(c.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  )
}
