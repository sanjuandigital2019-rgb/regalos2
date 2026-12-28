import Link from "next/link"
import { notFound } from "next/navigation"

import { orderDetail } from "@server/admin/orders"
import { db } from "@server/db"
import { ActionForm } from "../../../_components/action-form"
import { staffPage } from "../../../_components/guard"
import { Card, dateTime, day, DeliveryBadge, Field, money, OrderBadge } from "../../../_components/ui"
import { cancelOrder, refundOrder } from "../../../actions"

const PAYMENT_LABELS: Record<string, string> = {
  approved: "Aprobado",
  authorized: "Autorizado",
  pending: "Pendiente",
  in_process: "En proceso",
  rejected: "Rechazado",
  cancelled: "Cancelado",
  refunded: "Devuelto",
  charged_back: "Contracargo",
}

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  await staffPage()
  const { id } = await params
  const data = await orderDetail(db(), id)
  if (!data) notFound()
  const { order: o, items, payments, deliveries } = data
  const a = o.shippingAddress
  const left = o.total - o.refundedTotal
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-2xl text-grey-90">Pedido #{o.displayId}</h1>
        <OrderBadge status={o.status} />
      </div>
      <div className="grid gap-6 large:grid-cols-[1fr_360px]">
        <div>
          <Card title="Productos">
            <table className="adm-table">
              <tbody>
                {items.map((i) => (
                  <tr key={i.id}>
                    <td>
                      {i.quantity} × {i.productTitle}
                      {i.metadata?.gift_message && (
                        <span className="block text-xs italic text-grey-50">“{i.metadata.gift_message}”</span>
                      )}
                    </td>
                    <td className="text-right">{money(i.unitPrice * i.quantity)}</td>
                  </tr>
                ))}
                <tr>
                  <td>Envío</td>
                  <td className="text-right">{money(o.shippingTotal)}</td>
                </tr>
                <tr>
                  <td className="font-semibold">Total</td>
                  <td className="text-right font-semibold">{money(o.total)}</td>
                </tr>
                {o.refundedTotal > 0 && (
                  <tr>
                    <td className="text-red-700">Devuelto</td>
                    <td className="text-right text-red-700">−{money(o.refundedTotal)}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </Card>
          <Card title="Entregas">
            {deliveries.length === 0 && (
              <p className="text-sm text-grey-50">Todavía no hay entregas (se crean al pagarse).</p>
            )}
            {deliveries.map((d) => (
              <p key={d.id} className="flex flex-wrap items-center gap-2 text-sm">
                <Link href={`/admin/entregas/${d.id}`} className="adm-link">
                  {day(d.scheduledDate)} {d.windowStartsAt}–{d.windowEndsAt} desde {d.pickupName}
                </Link>
                <DeliveryBadge status={d.status} />
              </p>
            ))}
          </Card>
          <Card title="Pagos">
            {payments.length === 0 && <p className="text-sm text-grey-50">Sin pagos informados.</p>}
            {payments.map((p) => (
              <p key={p.id} className="text-sm">
                {dateTime(p.createdAt)} · {PAYMENT_LABELS[p.status] ?? p.status} · {money(p.amount)}
                {p.refundedAmount > 0 && <span className="text-red-700"> · devuelto {money(p.refundedAmount)}</span>}
                <span className="block text-xs text-grey-50">
                  {p.providerPaymentId.startsWith("prueba-") ? "Pago de prueba" : `Mercado Pago ${p.providerPaymentId}`}
                </span>
              </p>
            ))}
          </Card>
        </div>
        <div>
          <Card title="Cliente">
            <p className="text-sm">{o.email}</p>
            <p className="mt-2 text-sm text-grey-60">
              Para: {[a.first_name, a.last_name].filter(Boolean).join(" ")}
              <br />
              {[a.address_1, a.address_2, a.city].filter(Boolean).join(", ")}
              {a.phone && (
                <>
                  <br />
                  {a.phone}
                </>
              )}
            </p>
            <p className="mt-2 text-xs text-grey-50">Creado {dateTime(o.createdAt)}</p>
          </Card>
          {o.status === "paid" && left > 0 && (
            <Card title="Devolver dinero">
              <ActionForm
                action={refundOrder}
                submit="Devolver"
                resetOnOk
                danger
                confirm="¿Devolver este monto por Mercado Pago? No se puede deshacer."
              >
                <input type="hidden" name="id" value={o.id} />
                <Field
                  label="Monto"
                  hint={`Hasta ${money(left)}. Si devolvés todo, se cancelan las entregas que no salieron.`}
                >
                  <input name="amount" required inputMode="numeric" defaultValue={left} className="adm-input" />
                </Field>
              </ActionForm>
            </Card>
          )}
          {o.status === "pending_payment" && (
            <Card title="Cancelar">
              <ActionForm
                action={cancelOrder}
                submit="Cancelar pedido"
                danger
                confirm="¿Cancelar este pedido sin pagar? Se libera el stock."
              >
                <input type="hidden" name="id" value={o.id} />
              </ActionForm>
            </Card>
          )}
        </div>
      </div>
    </>
  )
}
