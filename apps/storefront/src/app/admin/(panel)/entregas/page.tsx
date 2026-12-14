import Link from "next/link"

import { listDeliveries } from "@server/admin/deliveries"
import { points } from "@server/admin/stock"
import { db } from "@server/db"
import { DELIVERY_STATUS_LABELS, type DeliveryStatus } from "@server/domain/delivery-status"
import { activateScheduledJob } from "@server/jobs"
import { staffPage } from "../../_components/guard"
import { day, DeliveryBadge, Empty, PageTitle } from "../../_components/ui"

const VIEWS: Record<string, { label: string; status?: DeliveryStatus[] }> = {
  activas: { label: "Para hacer", status: ["received", "preparing", "ready_for_pickup", "shipped", "problem"] },
  programadas: { label: "Programadas", status: ["scheduled"] },
  problemas: { label: "Con problema", status: ["problem"] },
  entregadas: { label: "Entregadas", status: ["delivered"] },
  todas: { label: "Todas" },
}

type Search = { vista?: string; punto?: string; desde?: string; hasta?: string }

export default async function DeliveriesPage({ searchParams }: { searchParams: Promise<Search> }) {
  await staffPage(false)
  const q = await searchParams
  // Los regalos de hoy pasan a la cola aunque el cron todavia no haya corrido
  await activateScheduledJob(db())
  const view = VIEWS[q.vista ?? ""] ? q.vista! : "activas"
  const date = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined)
  const [rows, pts] = await Promise.all([
    listDeliveries(db(), {
      status: VIEWS[view].status,
      pointId: q.punto || undefined,
      from: date(q.desde),
      to: date(q.hasta),
    }),
    points(db()),
  ])
  const link = (vista: string) =>
    `/admin/entregas?${new URLSearchParams({ ...q, vista } as Record<string, string>).toString()}`
  return (
    <>
      <PageTitle title="Entregas" />
      <div className="mb-4 flex flex-wrap gap-2">
        {Object.entries(VIEWS).map(([key, v]) => (
          <Link key={key} href={link(key)} className={key === view ? "adm-btn" : "adm-btn-light"}>
            {v.label}
          </Link>
        ))}
      </div>
      <form className="mb-4 flex flex-wrap items-end gap-3 text-sm">
        <input type="hidden" name="vista" value={view} />
        <label className="flex flex-col gap-1">
          Punto
          <select name="punto" defaultValue={q.punto ?? ""} className="adm-input">
            <option value="">Todos</option>
            {pts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          Desde
          <input type="date" name="desde" defaultValue={q.desde} className="adm-input" />
        </label>
        <label className="flex flex-col gap-1">
          Hasta
          <input type="date" name="hasta" defaultValue={q.hasta} className="adm-input" />
        </label>
        <button className="adm-btn-light">Filtrar</button>
      </form>
      <div className="overflow-x-auto rounded-large border border-grey-20 bg-white">
        {rows.length === 0 ? (
          <Empty>No hay entregas en esta vista.</Empty>
        ) : (
          <table className="adm-table">
            <thead>
              <tr>
                <th>Pedido</th>
                <th>Cuándo</th>
                <th>Para</th>
                <th>Punto</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d.id}>
                  <td>
                    <Link href={`/admin/entregas/${d.id}`} prefetch={false} className="adm-link font-medium">
                      #{d.orderDisplayId}
                    </Link>
                  </td>
                  <td>
                    {day(d.scheduledDate)} {d.windowStartsAt}–{d.windowEndsAt}
                  </td>
                  <td>
                    {d.recipientName}
                    <span className="block text-xs text-grey-50">
                      {(d.address as { address_1?: string })?.address_1}
                    </span>
                  </td>
                  <td>{d.pickupName}</td>
                  <td>
                    <DeliveryBadge status={d.status} />
                    {d.status === "problem" && d.problemReason && (
                      <span className="block text-xs text-red-700">{d.problemReason}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <p className="mt-3 text-xs text-grey-50">Estados: {Object.values(DELIVERY_STATUS_LABELS).join(" · ")}.</p>
    </>
  )
}
