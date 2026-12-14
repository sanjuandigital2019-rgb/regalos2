import Link from "next/link"

import { listProducts } from "@server/admin/catalog"
import { db } from "@server/db"
import { staffPage } from "../../_components/guard"
import { Badge, Empty, money, PageTitle } from "../../_components/ui"

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await staffPage()
  const { q = "" } = await searchParams
  const rows = await listProducts(db(), q)
  return (
    <>
      <PageTitle title="Productos">
        <Link href="/admin/productos/nuevo" className="adm-btn">
          Nuevo producto
        </Link>
      </PageTitle>
      <form className="mb-4 flex gap-2">
        <input name="q" defaultValue={q} placeholder="Buscar por nombre o SKU" className="adm-input max-w-sm" />
        <button className="adm-btn-light">Buscar</button>
      </form>
      <div className="overflow-x-auto rounded-large border border-grey-20 bg-white">
        {rows.length === 0 ? (
          <Empty>No hay productos.</Empty>
        ) : (
          <table className="adm-table">
            <thead>
              <tr>
                <th></th>
                <th>Nombre</th>
                <th>SKU</th>
                <th>Precio</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td className="w-14">
                    {p.thumbnail ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.thumbnail} alt="" className="h-10 w-10 rounded-base object-cover" />
                    ) : (
                      <div className="h-10 w-10 rounded-base bg-grey-10" />
                    )}
                  </td>
                  <td>
                    <Link href={`/admin/productos/${p.id}`} prefetch={false} className="adm-link font-medium">
                      {p.title}
                    </Link>
                  </td>
                  <td>{p.sku ?? "—"}</td>
                  <td>{money(p.price)}</td>
                  <td>{p.status === "published" ? <Badge tone="green">Publicado</Badge> : <Badge>Borrador</Badge>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  )
}
