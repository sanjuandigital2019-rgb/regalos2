import { notFound } from "next/navigation"
import QRCode from "qrcode"

import { deliveryDetail } from "@server/admin/deliveries"
import { baseUrl } from "@server/checkout/mercadopago"
import { db } from "@server/db"
import { canTransition, DELIVERY_STATUS_LABELS, type DeliveryStatus } from "@server/domain/delivery-status"
import { giftCodeForOrder, giftCodeSecret, giftUrl } from "@server/domain/gifting/gift-code"
import { ActionForm } from "../../../_components/action-form"
import { staffPage } from "../../../_components/guard"
import { PrintQr } from "../../../_components/print-qr"
import { Card, dateTime, day, DeliveryBadge, Field, money } from "../../../_components/ui"
import { setDeliveryStatus } from "../../../actions"

type Line = { title: string; quantity: number; role: string; box_id: string | null; message: string | null }
type Address = { address_1?: string; address_2?: string | null; city?: string; postal_code?: string | null }

const ALL: DeliveryStatus[] = [
  "scheduled",
  "received",
  "preparing",
  "ready_for_pickup",
  "shipped",
  "delivered",
  "problem",
  "cancelled",
]

async function giftQr(orderId: string) {
  try {
    const url = giftUrl(giftCodeForOrder(orderId, giftCodeSecret()), baseUrl())
    const svg = await QRCode.toString(url, {
      type: "svg",
      errorCorrectionLevel: "M",
      margin: 2,
      color: { dark: "#5B2333", light: "#ffffff" },
    })
    return { url, svg }
  } catch {
    return null
  }
}

export default async function DeliveryPage({ params }: { params: Promise<{ id: string }> }) {
  const staff = await staffPage(false)
  const { id } = await params
  const d = await deliveryDetail(db(), id)
  if (!d) notFound()
  const next = ALL.filter((to) => canTransition(d.status, to, d.previousStatus))
  const lines = ((d.items as { lines?: Line[] })?.lines ?? []) as Line[]
  const address = (d.address ?? {}) as Address
  const messages = Array.from(new Set(lines.map((l) => l.message).filter(Boolean)))
  const qr = await giftQr(d.orderId)
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${d.latitude},${d.longitude}`

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-2xl text-grey-90">Pedido #{d.orderDisplayId}</h1>
        <DeliveryBadge status={d.status} />
      </div>
      <div className="grid gap-6 large:grid-cols-[1fr_380px]">
        <div>
          <Card title="Entrega">
            <dl className="grid grid-cols-[140px_1fr] gap-y-2 text-sm">
              <dt className="text-grey-50">Cuándo</dt>
              <dd>
                {day(d.scheduledDate)}, de {d.windowStartsAt} a {d.windowEndsAt}
              </dd>
              <dt className="text-grey-50">Para</dt>
              <dd>
                {d.recipientName}
                {d.recipientPhone && (
                  <a href={`tel:${d.recipientPhone}`} className="adm-link ml-2">
                    {d.recipientPhone}
                  </a>
                )}
              </dd>
              <dt className="text-grey-50">Dirección</dt>
              <dd>
                {[address.address_1, address.address_2, address.city].filter(Boolean).join(", ")}{" "}
                <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="adm-link">
                  Ver en el mapa
                </a>
              </dd>
              {d.specialInstructions && (
                <>
                  <dt className="text-grey-50">Indicaciones</dt>
                  <dd>{d.specialInstructions}</dd>
                </>
              )}
              <dt className="text-grey-50">Sale de</dt>
              <dd>
                {d.pickupName}
                {d.pickupAddress && <span className="text-grey-50"> ({d.pickupAddress})</span>}
              </dd>
              <dt className="text-grey-50">Distancia</dt>
              <dd>{d.distanceKm != null ? `${d.distanceKm.toFixed(1)} km` : "—"}</dd>
              {staff.role === "admin" && (
                <>
                  <dt className="text-grey-50">Envío cobrado</dt>
                  <dd>
                    {money(d.estimatedCost)}
                    {d.actualCost != null && <span className="text-grey-50"> · costo real {money(d.actualCost)}</span>}
                  </dd>
                </>
              )}
              {d.carrierName && (
                <>
                  <dt className="text-grey-50">Mensajería</dt>
                  <dd>
                    {d.carrierName}
                    {d.trackingUrl && (
                      <a href={d.trackingUrl} target="_blank" rel="noopener noreferrer" className="adm-link ml-2">
                        Seguimiento
                      </a>
                    )}
                  </dd>
                </>
              )}
            </dl>
          </Card>

          <Card title="Qué hay que armar">
            <ul className="flex flex-col gap-1 text-sm">
              {lines.map((l, i) => (
                <li key={i}>
                  {l.quantity} × {l.title}
                  {l.role === "box" && <span className="text-grey-50"> (caja)</span>}
                  {l.role === "item" && <span className="text-grey-50"> (va en la caja)</span>}
                  {l.role === "extra" && <span className="text-grey-50"> (extra)</span>}
                </li>
              ))}
            </ul>
            {messages.map((m, i) => (
              <blockquote
                key={i}
                className="mt-4 rounded-rounded border-l-4 border-[#5B2333] bg-grey-5 p-3 text-sm italic"
              >
                {m}
              </blockquote>
            ))}
          </Card>

          <Card title="Historial">
            <ol className="flex flex-col gap-2 text-sm">
              {d.events.map((e) => (
                <li key={e.id}>
                  <span className="text-grey-50">{dateTime(e.createdAt)}</span> ·{" "}
                  {e.fromStatus ? `${DELIVERY_STATUS_LABELS[e.fromStatus]} → ` : ""}
                  <strong>{DELIVERY_STATUS_LABELS[e.toStatus]}</strong>
                  {e.note && <span className="block text-grey-60">{e.note}</span>}
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <div>
          {next.length > 0 && (
            <Card title="Cambiar estado">
              <ActionForm action={setDeliveryStatus} submit="Guardar estado" resetOnOk>
                <input type="hidden" name="id" value={d.id} />
                <Field label="Nuevo estado">
                  <select name="to" required className="adm-input">
                    {next.map((s) => (
                      <option key={s} value={s}>
                        {DELIVERY_STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </Field>
                {next.includes("shipped") && (
                  <>
                    <Field label="Mensajería" hint="Obligatoria para marcarla como enviada.">
                      <input name="carrier_name" defaultValue={d.carrierName ?? ""} className="adm-input" />
                    </Field>
                    <Field label="Link de seguimiento (opcional)">
                      <input name="tracking_url" type="url" defaultValue={d.trackingUrl ?? ""} className="adm-input" />
                    </Field>
                  </>
                )}
                {next.includes("problem") && (
                  <Field label="Qué problema hubo" hint="Solo si elegís Problema.">
                    <textarea name="problem_reason" rows={2} maxLength={500} className="adm-input" />
                  </Field>
                )}
                {staff.role === "admin" && (
                  <Field label="Costo real del envío (opcional)">
                    <input name="actual_cost" inputMode="numeric" className="adm-input" />
                  </Field>
                )}
                <Field label="Nota (opcional)">
                  <input name="note" maxLength={500} className="adm-input" />
                </Field>
              </ActionForm>
            </Card>
          )}
          {qr && (
            <Card title="QR del regalo">
              <p className="mb-3 text-sm text-grey-60">
                Imprimilo y pegalo en la caja: quien lo recibe ve la dedicatoria, sin precios.
              </p>
              <div className="mx-auto w-48" dangerouslySetInnerHTML={{ __html: qr.svg }} />
              <PrintQr svg={qr.svg} orderNumber={d.orderDisplayId ?? 0} />
            </Card>
          )}
        </div>
      </div>
    </>
  )
}
