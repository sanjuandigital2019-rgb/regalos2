import Link from "next/link"

import { listMovements, listThresholds, replenishment, stockTable } from "@server/admin/stock"
import { db } from "@server/db"
import { STOCK_MOVEMENT_LABELS } from "@server/domain/stock"
import { ActionForm } from "../../_components/action-form"
import { staffPage } from "../../_components/guard"
import { Card, dateTime, Empty, Field, PageTitle } from "../../_components/ui"
import { adjustStock, importStock, setThreshold, transferStock } from "../../actions"

const TABS = {
  stock: "Stock",
  cargar: "Cargar y transferir",
  reponer: "Reposición",
  movimientos: "Movimientos",
} as const
type Tab = keyof typeof TABS

const ROWS = 6

export default async function StockPage({ searchParams }: { searchParams: Promise<{ tab?: string; punto?: string }> }) {
  await staffPage()
  const q = await searchParams
  const tab: Tab = q.tab && q.tab in TABS ? (q.tab as Tab) : "stock"
  const { items, points, levels } = await stockTable(db())
  const name = (variantId: string) => {
    const i = items.find((x) => x.variantId === variantId)
    return i ? `${i.productTitle}${i.sku ? ` (${i.sku})` : ""}` : variantId
  }
  const pointName = (id: string | null) => (id ? points.find((p) => p.id === id)?.name ?? id : "Todos los puntos")
  const level = (variantId: string, pointId: string) =>
    levels.find((l) => l.variantId === variantId && l.pointId === pointId)

  const productOptions = (
    <>
      <option value="">Elegí un producto</option>
      {items.map((i) => (
        <option key={i.variantId} value={i.variantId}>
          {name(i.variantId)}
        </option>
      ))}
    </>
  )
  const pointOptions = points.map((p) => (
    <option key={p.id} value={p.id}>
      {p.name}
      {p.isActive ? "" : " (inactivo)"}
    </option>
  ))
  const lines = (
    <div className="flex flex-col gap-2">
      {Array.from({ length: ROWS }, (_, i) => (
        <div key={i} className="grid grid-cols-[1fr_120px] gap-2">
          <select name="variant_id" className="adm-input">
            {productOptions}
          </select>
          <input name="quantity" inputMode="numeric" placeholder="Cantidad" className="adm-input" />
        </div>
      ))}
    </div>
  )

  return (
    <>
      <PageTitle title="Stock por punto" />
      <div className="mb-6 flex flex-wrap gap-2">
        {Object.entries(TABS).map(([key, label]) => (
          <Link key={key} href={`/admin/stock?tab=${key}`} className={key === tab ? "adm-btn" : "adm-btn-light"}>
            {label}
          </Link>
        ))}
      </div>

      {tab === "stock" && (
        <div className="overflow-x-auto rounded-large border border-grey-20 bg-white">
          {items.length === 0 || points.length === 0 ? (
            <Empty>Cargá productos y puntos aliados para ver el stock.</Empty>
          ) : (
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Producto</th>
                  {points.map((p) => (
                    <th key={p.id}>{p.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((i) => (
                  <tr key={i.variantId}>
                    <td>
                      {name(i.variantId)}
                      {i.productStatus !== "published" && <span className="block text-xs text-grey-50">Borrador</span>}
                    </td>
                    {points.map((p) => {
                      const l = level(i.variantId, p.id)
                      return (
                        <td key={p.id}>
                          {l?.quantity ?? 0}
                          {(l?.reserved ?? 0) > 0 && (
                            <span className="block text-xs text-amber-700">{l!.reserved} reservadas</span>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="p-3 text-xs text-grey-50">
            Reservadas: apartadas por pedidos que todavía no salieron. Se descuentan al marcar la entrega como enviada.
          </p>
        </div>
      )}

      {tab === "cargar" && (
        <div className="grid gap-6 large:grid-cols-2">
          <Card title="Ingreso o ajuste">
            <ActionForm action={adjustStock} submit="Guardar" resetOnOk>
              <Field label="Punto">
                <select name="point_id" required className="adm-input">
                  {pointOptions}
                </select>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Qué es">
                  <select name="kind" className="adm-input">
                    <option value="entry">Ingreso de mercadería</option>
                    <option value="adjustment">Ajuste (conteo, rotura, pérdida)</option>
                  </select>
                </Field>
                <Field label="Cantidad">
                  <select name="mode" className="adm-input">
                    <option value="add">Sumar (o restar con −)</option>
                    <option value="set">Fijar el total</option>
                  </select>
                </Field>
              </div>
              {lines}
              <Field label="Nota (opcional)">
                <input name="note" maxLength={300} className="adm-input" />
              </Field>
            </ActionForm>
          </Card>
          <Card title="Transferir entre puntos">
            <ActionForm action={transferStock} submit="Transferir" resetOnOk>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Desde">
                  <select name="from_point_id" required className="adm-input">
                    {pointOptions}
                  </select>
                </Field>
                <Field label="Hacia">
                  <select name="to_point_id" required className="adm-input">
                    {pointOptions}
                  </select>
                </Field>
              </div>
              {lines}
              <Field label="Nota (opcional)">
                <input name="note" maxLength={300} className="adm-input" />
              </Field>
            </ActionForm>
          </Card>
          <Card title="Cargar planilla CSV">
            <p className="mb-3 text-sm text-grey-60">
              Columnas: <code>sku</code>, <code>punto</code> (nombre del punto), <code>cantidad</code> y, opcional,{" "}
              <code>modo</code> (<code>fijar</code> o <code>sumar</code>). Si una fila está mal, no se carga ninguna.
            </p>
            <ActionForm action={importStock} submit="Cargar planilla" resetOnOk>
              <input type="file" name="file" accept=".csv,text/csv" required className="text-sm" />
            </ActionForm>
          </Card>
        </div>
      )}

      {tab === "reponer" && (
        <Replenishment name={name} pointName={pointName} productOptions={productOptions} pointOptions={pointOptions} />
      )}

      {tab === "movimientos" && <Movements pointId={q.punto} pointOptions={pointOptions} />}
    </>
  )
}

async function Replenishment({
  name,
  pointName,
  productOptions,
  pointOptions,
}: {
  name: (id: string) => string
  pointName: (id: string | null) => string
  productOptions: React.ReactNode
  pointOptions: React.ReactNode
}) {
  const [lines, thresholds] = await Promise.all([replenishment(db()), listThresholds(db())])
  return (
    <>
      <Card title="Hay que reponer">
        {lines.length === 0 ? (
          <Empty>Nada por debajo del mínimo.</Empty>
        ) : (
          <table className="adm-table">
            <thead>
              <tr>
                <th>Producto</th>
                <th>Punto</th>
                <th>Disponible</th>
                <th>Mínimo</th>
                <th>Reponer</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => (
                <tr key={`${l.inventory_item_id}-${l.location_id}`}>
                  <td>{name(l.inventory_item_id)}</td>
                  <td>{pointName(l.location_id)}</td>
                  <td className="text-red-700">{l.available}</td>
                  <td>{l.min_quantity}</td>
                  <td className="font-semibold">{l.suggested}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      <Card title="Mínimos">
        <table className="adm-table mb-6">
          <thead>
            <tr>
              <th>Producto</th>
              <th>Punto</th>
              <th>Mínimo</th>
              <th>Objetivo</th>
            </tr>
          </thead>
          <tbody>
            {thresholds.map((t) => (
              <tr key={t.id}>
                <td>{name(t.variantId)}</td>
                <td>{pointName(t.pointId)}</td>
                <td>{t.minQuantity}</td>
                <td>{t.targetQuantity}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <ActionForm action={setThreshold} submit="Guardar mínimo" className="grid gap-3 small:grid-cols-4">
          <select name="variant_id" required className="adm-input">
            {productOptions}
          </select>
          <select name="point_id" className="adm-input">
            <option value="">Todos los puntos</option>
            {pointOptions}
          </select>
          <input name="min" required inputMode="numeric" placeholder="Mínimo (0 lo borra)" className="adm-input" />
          <input name="target" required inputMode="numeric" placeholder="Objetivo" className="adm-input" />
        </ActionForm>
      </Card>
    </>
  )
}

async function Movements({ pointId, pointOptions }: { pointId?: string; pointOptions: React.ReactNode }) {
  const rows = await listMovements(db(), { pointId: pointId || undefined })
  return (
    <>
      <form className="mb-4 flex gap-2">
        <input type="hidden" name="tab" value="movimientos" />
        <select name="punto" defaultValue={pointId ?? ""} className="adm-input w-auto">
          <option value="">Todos los puntos</option>
          {pointOptions}
        </select>
        <button className="adm-btn-light">Filtrar</button>
      </form>
      <div className="overflow-x-auto rounded-large border border-grey-20 bg-white">
        {rows.length === 0 ? (
          <Empty>Sin movimientos.</Empty>
        ) : (
          <table className="adm-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Producto</th>
                <th>Punto</th>
                <th>Tipo</th>
                <th>Cambio</th>
                <th>Quedó</th>
                <th>Quién</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ movement: m, productTitle, sku, pointName, actor }) => (
                <tr key={m.id}>
                  <td>{dateTime(m.createdAt)}</td>
                  <td>
                    {productTitle ?? m.variantId}
                    {sku && <span className="text-grey-50"> ({sku})</span>}
                    {m.note && <span className="block text-xs text-grey-50">{m.note}</span>}
                  </td>
                  <td>{pointName ?? m.pointId}</td>
                  <td>{STOCK_MOVEMENT_LABELS[m.kind] ?? m.kind}</td>
                  <td className={m.quantityDelta < 0 ? "text-red-700" : "text-green-700"}>
                    {m.quantityDelta > 0 ? "+" : ""}
                    {m.quantityDelta}
                  </td>
                  <td>{m.quantityAfter}</td>
                  <td>{actor ?? "Sistema"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  )
}
