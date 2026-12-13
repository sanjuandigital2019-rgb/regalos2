import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ChartBar, Sparkles } from "@medusajs/icons"
import { Button, Container, Heading, Select, Table, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { errorMessage, sdk } from "../../lib/sdk"

type Report = {
  days: number
  from: string
  to: string
  orders: number
  revenue: number
  average_ticket: number
  by_day: { date: string; orders: number; revenue: number }[]
  top_products: { title: string; quantity: number; revenue: number }[]
}

const money = (n: number) => `$ ${Math.round(n).toLocaleString("es-AR")}`
const dayLabel = (iso: string) => {
  const [, m, d] = iso.split("-")
  return `${d}/${m}`
}

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div className="flex flex-col gap-1 rounded-lg border px-4 py-3">
    <Text size="small" className="text-ui-fg-subtle">
      {label}
    </Text>
    <Text size="xlarge" weight="plus">
      {value}
    </Text>
  </div>
)

const VentasPage = () => {
  const [days, setDays] = useState("30")
  const [summary, setSummary] = useState<string | null>(null)
  const { data, isLoading } = useQuery({
    queryKey: ["sales", days],
    queryFn: () => sdk.client.fetch<{ report: Report }>("/admin/sales", { query: { days } }),
  })
  const ask = useMutation({
    mutationFn: () =>
      sdk.client.fetch<{ summary: string }>("/admin/sales/summary", { method: "POST", body: { days: Number(days) } }),
    onSuccess: (r) => setSummary(r.summary || "La IA no pudo armar el resumen. Probá de nuevo más tarde."),
    onError: (e) => toast.error(errorMessage(e)),
  })
  const report = data?.report
  const max = Math.max(1, ...(report?.by_day ?? []).map((d) => d.revenue))

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div>
          <Heading level="h1">Ventas</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Pedidos reales del período, sin los cancelados. Los montos incluyen el envío.
          </Text>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-40">
            <Select
              value={days}
              onValueChange={(v) => {
                setDays(v)
                setSummary(null)
              }}
            >
              <Select.Trigger>
                <Select.Value />
              </Select.Trigger>
              <Select.Content>
                <Select.Item value="7">Últimos 7 días</Select.Item>
                <Select.Item value="30">Últimos 30 días</Select.Item>
                <Select.Item value="90">Últimos 90 días</Select.Item>
              </Select.Content>
            </Select>
          </div>
          <Button size="small" variant="secondary" isLoading={ask.isPending} onClick={() => ask.mutate()}>
            <Sparkles /> Resumen con IA
          </Button>
        </div>
      </div>
      {isLoading || !report ? (
        <div className="px-6 py-4">
          <Text size="small" className="text-ui-fg-subtle">
            Cargando…
          </Text>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 px-6 py-4 md:grid-cols-3">
            <Stat label="Facturado" value={money(report.revenue)} />
            <Stat label="Pedidos" value={String(report.orders)} />
            <Stat label="Ticket promedio" value={money(report.average_ticket)} />
          </div>
          {summary && (
            <div className="px-6 py-4">
              <Text size="small" weight="plus" className="mb-2">
                Resumen de la IA
              </Text>
              <Text size="small" className="whitespace-pre-line text-ui-fg-subtle">
                {summary}
              </Text>
            </div>
          )}
          <div className="px-6 py-4">
            <Text size="small" weight="plus" className="mb-3">
              Facturado por día
            </Text>
            <div className="flex h-40 items-end gap-[2px]" role="img" aria-label="Facturado por día">
              {report.by_day.map((d) => (
                <div
                  key={d.date}
                  title={`${dayLabel(d.date)}: ${money(d.revenue)} en ${d.orders} pedido${d.orders === 1 ? "" : "s"}`}
                  className="flex-1 rounded-t bg-ui-fg-interactive"
                  style={{
                    height: `${Math.max(d.revenue ? 4 : 1, (d.revenue / max) * 100)}%`,
                    opacity: d.revenue ? 1 : 0.25,
                  }}
                />
              ))}
            </div>
            <div className="mt-1 flex justify-between">
              <Text size="xsmall" className="text-ui-fg-muted">
                {dayLabel(report.from)}
              </Text>
              <Text size="xsmall" className="text-ui-fg-muted">
                {dayLabel(report.to)}
              </Text>
            </div>
          </div>
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>Producto más vendido</Table.HeaderCell>
                <Table.HeaderCell className="text-right">Unidades</Table.HeaderCell>
                <Table.HeaderCell className="text-right">Facturado</Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {report.top_products.map((p) => (
                <Table.Row key={p.title}>
                  <Table.Cell>{p.title}</Table.Cell>
                  <Table.Cell className="text-right">{p.quantity}</Table.Cell>
                  <Table.Cell className="text-right">{money(p.revenue)}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
          {!report.top_products.length && (
            <div className="px-6 py-4">
              <Text size="small" className="text-ui-fg-subtle">
                Todavía no hay pedidos en este período.
              </Text>
            </div>
          )}
        </>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Ventas",
  icon: ChartBar,
})

export default VentasPage
