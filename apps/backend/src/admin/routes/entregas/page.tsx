import { defineRouteConfig } from "@medusajs/admin-sdk"
import { TruckFast } from "@medusajs/icons"
import { Badge, Container, Heading, Input, StatusBadge, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { addressLine, groupItems, STATUS_COLORS, STATUS_LABELS, windowText } from "../../lib/deliveries"
import { sdk } from "../../lib/sdk"
import { Delivery, DeliveryStatus } from "../../lib/types"
import { DeliveryDrawer } from "./delivery-drawer"

type Tab = "active" | DeliveryStatus | "closed"
type Response = { deliveries: Delivery[]; counts: Record<DeliveryStatus, number> }

const TABS: { id: Tab; label: string }[] = [
  { id: "active", label: "Activas" },
  { id: "received", label: "Para preparar" },
  { id: "preparing", label: "Preparando" },
  { id: "ready_for_pickup", label: "Para retirar" },
  { id: "shipped", label: "En camino" },
  { id: "problem", label: "Con problema" },
  { id: "scheduled", label: "Programadas" },
  { id: "closed", label: "Cerradas" },
]

const tabCount = (tab: Tab, counts?: Record<DeliveryStatus, number>) => {
  if (!counts) {
    return null
  }
  if (tab === "active") {
    return counts.scheduled + counts.received + counts.preparing + counts.ready_for_pickup + counts.shipped + counts.problem
  }
  if (tab === "closed") {
    return counts.delivered + counts.cancelled
  }
  return counts[tab]
}

const EntregasPage = () => {
  const [tab, setTab] = useState<Tab>("active")
  const [q, setQ] = useState("")
  const [openId, setOpenId] = useState<string | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ["deliveries", tab, q],
    queryFn: () => sdk.client.fetch<Response>(`/admin/deliveries?status=${tab}${q ? `&q=${encodeURIComponent(q)}` : ""}`),
    // Los pedidos nuevos aparecen solos
    refetchInterval: 30_000,
  })
  const deliveries = data?.deliveries ?? []
  const open = deliveries.find((d) => d.id === openId) ?? null

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-col gap-y-3 px-6 py-4">
        <div>
          <Heading level="h1">Entregas</Heading>
          <Text size="small" className="text-ui-fg-subtle">Pedidos para preparar, retirar y entregar. Se actualiza solo.</Text>
        </div>
        <div className="flex flex-wrap gap-2" role="tablist">
          {TABS.map((t) => {
            const count = tabCount(t.id, data?.counts)
            const selected = tab === t.id
            return (
              <button
                key={t.id}
                role="tab"
                aria-selected={selected}
                onClick={() => setTab(t.id)}
                className={`rounded-full border px-3 py-1 txt-compact-small ${selected ? "bg-ui-bg-interactive text-ui-fg-on-color" : "bg-ui-bg-base"}`}
              >
                {t.label}
                {count ? <span className="ml-1 opacity-80">({count})</span> : null}
              </button>
            )
          })}
        </div>
        <Input type="search" size="small" className="max-w-xs" placeholder="Buscar por pedido, nombre o punto" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <ul className="divide-y">
        {deliveries.map((d) => {
          const content = groupItems(d.items.lines)
          const pieces = d.items.lines.filter((l) => l.role !== "box").reduce((acc, l) => acc + l.quantity, 0)
          return (
            <li key={d.id}>
              <button className="flex w-full flex-col gap-y-1 px-6 py-4 text-left hover:bg-ui-bg-base-hover" onClick={() => setOpenId(d.id)} data-testid="delivery-card">
                <div className="flex items-center justify-between gap-x-2">
                  <Text weight="plus">
                    Pedido #{d.order_display_id} · {d.recipient_name}
                  </Text>
                  <StatusBadge color={STATUS_COLORS[d.status]}>{STATUS_LABELS[d.status]}</StatusBadge>
                </div>
                <Text size="small" className="text-ui-fg-subtle">
                  Retirar en {d.pickup_name} → {addressLine(d.address)}
                </Text>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Text size="small">{windowText(d)}</Text>
                  <Text size="small" className="text-ui-fg-subtle">
                    {content.boxes.length > 0 && `${content.boxes.length} ${content.boxes.length === 1 ? "caja" : "cajas"} · `}
                    {pieces} {pieces === 1 ? "pieza" : "piezas"}
                  </Text>
                  {d.special_instructions && <Badge size="2xsmall" color="orange">Con instrucciones</Badge>}
                  {d.status === "problem" && <Badge size="2xsmall" color="red">{d.problem_reason}</Badge>}
                  {!d.guardian_user_id && !["delivered", "cancelled"].includes(d.status) && <Badge size="2xsmall">Sin asignar</Badge>}
                </div>
              </button>
            </li>
          )
        })}
      </ul>
      {(isLoading || !deliveries.length) && (
        <div className="px-6 py-6">
          <Text size="small" className="text-ui-fg-subtle">
            {isLoading ? "Cargando…" : "No hay entregas en esta lista. Cuando entre un pedido aparece acá y suena en la campana."}
          </Text>
        </div>
      )}
      {open && <DeliveryDrawer key={open.id + open.status} delivery={open} onClose={() => setOpenId(null)} />}
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Entregas",
  icon: TruckFast,
})

export default EntregasPage
