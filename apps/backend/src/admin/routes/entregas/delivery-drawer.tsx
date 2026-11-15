import { Badge, Button, Drawer, Heading, Input, Label, StatusBadge, Text, Textarea, toast } from "@medusajs/ui"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import {
  addressLine,
  canCancel,
  canReportProblem,
  groupItems,
  mapsUrl,
  money,
  nextStep,
  STATUS_COLORS,
  STATUS_LABELS,
  windowText,
} from "../../lib/deliveries"
import { errorMessage, sdk } from "../../lib/sdk"
import { GiftQr } from "./gift-qr"
import { Delivery, DeliveryStatus } from "../../lib/types"

const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso))

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="flex flex-col gap-y-2">
    <Heading level="h3" className="txt-compact-small-plus text-ui-fg-subtle uppercase tracking-wide">
      {title}
    </Heading>
    {children}
  </section>
)

type Props = { delivery: Delivery; onClose: () => void }

/** Ficha completa de una entrega y las acciones del Guardian. */
export const DeliveryDrawer = ({ delivery, onClose }: Props) => {
  const queryClient = useQueryClient()
  const [carrier, setCarrier] = useState(delivery.carrier_name ?? "")
  const [tracking, setTracking] = useState(delivery.tracking_url ?? "")
  const [actualCost, setActualCost] = useState(delivery.actual_cost !== null ? String(Number(delivery.actual_cost)) : "")
  const [problem, setProblem] = useState("")
  const [reporting, setReporting] = useState(false)

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["deliveries"] })
  const step = nextStep(delivery)
  const editable = !["delivered", "cancelled"].includes(delivery.status)
  const content = groupItems(delivery.items.lines)

  const costBody = () => ({
    carrier_name: carrier.trim() || null,
    tracking_url: tracking.trim() || null,
    actual_cost: actualCost.trim() === "" ? null : Number(actualCost),
  })

  const saveDetails = useMutation({
    mutationFn: () => sdk.client.fetch(`/admin/deliveries/${delivery.id}`, { method: "POST", body: costBody() }),
    onSuccess: () => {
      refresh()
      toast.success("Datos guardados")
    },
    onError: (e) => toast.error("No se pudo guardar", { description: errorMessage(e) }),
  })

  const take = useMutation({
    mutationFn: (value: boolean) => sdk.client.fetch(`/admin/deliveries/${delivery.id}`, { method: "POST", body: { take: value } }),
    onSuccess: refresh,
    onError: (e) => toast.error("No se pudo asignar", { description: errorMessage(e) }),
  })

  const change = useMutation({
    mutationFn: (body: { status: DeliveryStatus; problem_reason?: string }) =>
      sdk.client.fetch(`/admin/deliveries/${delivery.id}/status`, {
        method: "POST",
        body: { ...body, ...(body.status === "shipped" || body.status === "delivered" ? costBody() : {}) },
      }),
    onSuccess: (_, body) => {
      refresh()
      toast.success(`Entrega: ${STATUS_LABELS[body.status]}`)
      onClose()
    },
    onError: (e) => toast.error("No se pudo cambiar el estado", { description: errorMessage(e) }),
  })

  const advance = () => {
    if (!step) {
      return
    }
    if (step.to === "shipped" && !carrier.trim()) {
      toast.error("Cargá la mensajería", { description: "Hace falta antes de marcar el envío." })
      return
    }
    change.mutate({ status: step.to })
  }

  return (
    <Drawer open onOpenChange={(open) => !open && onClose()}>
      <Drawer.Content className="max-w-xl">
        <Drawer.Header>
          <div className="flex items-center gap-x-3">
            <Drawer.Title>Pedido #{delivery.order_display_id}</Drawer.Title>
            <StatusBadge color={STATUS_COLORS[delivery.status]}>{STATUS_LABELS[delivery.status]}</StatusBadge>
          </div>
        </Drawer.Header>
        <Drawer.Body className="flex flex-col gap-y-6 overflow-y-auto">
          {delivery.status === "problem" && (
            <div className="rounded-lg border border-ui-border-error bg-ui-bg-subtle p-3" role="alert">
              <Text size="small" weight="plus">Problema</Text>
              <Text size="small">{delivery.problem_reason}</Text>
            </div>
          )}

          <Section title="Retirar en">
            <Text weight="plus">{delivery.pickup_name}</Text>
            {delivery.pickup_address && <Text size="small" className="text-ui-fg-subtle">{delivery.pickup_address}</Text>}
          </Section>

          <Section title="Llevar a">
            <Text weight="plus">{delivery.recipient_name}</Text>
            <Text size="small">{addressLine(delivery.address)}</Text>
            <div className="flex flex-wrap gap-x-4">
              <a className="txt-compact-small text-ui-fg-interactive" href={mapsUrl(delivery.address)} target="_blank" rel="noreferrer">
                Abrir en el mapa
              </a>
              {delivery.recipient_phone && (
                <a className="txt-compact-small text-ui-fg-interactive" href={`tel:${delivery.recipient_phone}`}>
                  Llamar {delivery.recipient_phone}
                </a>
              )}
            </div>
            <Text size="small" className="text-ui-fg-subtle">Entrega: {windowText(delivery)}</Text>
            {delivery.special_instructions && (
              <div className="rounded-lg bg-ui-bg-subtle p-3">
                <Text size="small" weight="plus">Instrucciones</Text>
                <Text size="small">{delivery.special_instructions}</Text>
              </div>
            )}
          </Section>

          <Section title="Qué preparar">
            <ul className="flex flex-col gap-y-3">
              {content.boxes.map(({ box, contents }, i) => (
                <li key={i} className="rounded-lg border p-3">
                  <Text weight="plus">{box?.title ?? "Caja"}</Text>
                  <ul className="mt-1 flex flex-col gap-y-1">
                    {contents.map((c, j) => (
                      <li key={j}>
                        <Text size="small">
                          {c.quantity} × {c.title}
                          {c.role === "extra" && <Badge size="2xsmall" className="ml-2">Extra</Badge>}
                        </Text>
                        {c.message && (
                          <Text size="small" className="mt-1 rounded bg-ui-bg-subtle p-2 italic">
                            Mensaje de la tarjeta: &ldquo;{c.message}&rdquo;
                          </Text>
                        )}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
              {content.singles.map((s, i) => (
                <li key={i}>
                  <Text size="small">{s.quantity} × {s.title}</Text>
                </li>
              ))}
            </ul>
          </Section>

          <Section title="QR del regalo">
            <GiftQr deliveryId={delivery.id} orderNumber={delivery.order_display_id} />
          </Section>

          {editable && (
            <Section title="Envío">
              <Text size="small" className="text-ui-fg-subtle">
                Costo estimado: {money(delivery.estimated_cost, delivery.currency_code)}
              </Text>
              <div className="flex flex-col gap-y-1">
                <Label htmlFor="carrier">Mensajería</Label>
                <Input id="carrier" value={carrier} onChange={(e) => setCarrier(e.target.value)} placeholder="Andreani, OCA, moto…" />
              </div>
              <div className="flex flex-col gap-y-1">
                <Label htmlFor="tracking">Link de seguimiento</Label>
                <Input id="tracking" type="url" value={tracking} onChange={(e) => setTracking(e.target.value)} placeholder="https://…" />
              </div>
              <div className="flex flex-col gap-y-1">
                <Label htmlFor="cost">Costo real</Label>
                <Input id="cost" type="number" min={0} value={actualCost} onChange={(e) => setActualCost(e.target.value)} />
              </div>
              <div>
                <Button size="small" variant="secondary" isLoading={saveDetails.isPending} onClick={() => saveDetails.mutate()}>
                  Guardar datos del envío
                </Button>
              </div>
            </Section>
          )}
          {!editable && (
            <Section title="Envío">
              <Text size="small">{delivery.carrier_name ?? "Sin mensajería"} · costo real {money(delivery.actual_cost, delivery.currency_code)}</Text>
              {delivery.tracking_url && (
                <a className="txt-compact-small text-ui-fg-interactive" href={delivery.tracking_url} target="_blank" rel="noreferrer">
                  Ver seguimiento
                </a>
              )}
            </Section>
          )}

          <Section title="Historial">
            <ul className="flex flex-col gap-y-1">
              {[...delivery.events]
                .sort((a, b) => b.created_at.localeCompare(a.created_at))
                .map((e) => (
                  <li key={e.id}>
                    <Text size="small">
                      <span className="text-ui-fg-subtle">{formatDateTime(e.created_at)}</span> · {STATUS_LABELS[e.to_status]}
                      {e.note ? ` · ${e.note}` : ""}
                    </Text>
                  </li>
                ))}
            </ul>
          </Section>

          {reporting && (
            <Section title="Marcar problema">
              <Textarea value={problem} onChange={(e) => setProblem(e.target.value)} placeholder="Contá qué pasó: falta un producto, nadie atiende, dirección incorrecta…" rows={3} />
              <div className="flex gap-x-2">
                <Button variant="danger" isLoading={change.isPending} disabled={!problem.trim()} onClick={() => change.mutate({ status: "problem", problem_reason: problem })}>
                  Marcar problema
                </Button>
                <Button variant="secondary" onClick={() => setReporting(false)}>Volver</Button>
              </div>
            </Section>
          )}
        </Drawer.Body>
        <Drawer.Footer className="flex-wrap">
          {editable && (
            <Button variant="transparent" size="small" isLoading={take.isPending} onClick={() => take.mutate(!delivery.guardian_user_id)}>
              {delivery.guardian_user_id ? "Soltar entrega" : "Tomar entrega"}
            </Button>
          )}
          {canCancel(delivery.status) && (
            <Button variant="secondary" size="small" onClick={() => window.confirm("¿Cancelar esta entrega?") && change.mutate({ status: "cancelled" })}>
              Cancelar entrega
            </Button>
          )}
          {canReportProblem(delivery.status) && !reporting && (
            <Button variant="secondary" size="small" onClick={() => setReporting(true)}>Hubo un problema</Button>
          )}
          {step && (
            <Button isLoading={change.isPending && !reporting} onClick={advance} data-testid="advance">
              {step.label}
            </Button>
          )}
        </Drawer.Footer>
      </Drawer.Content>
    </Drawer>
  )
}
