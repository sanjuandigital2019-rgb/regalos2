import { Badge, Button, Table, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { sdk } from "../../lib/sdk"
import { StockLocationSummary, StockMovement } from "../../lib/types"
import { LocationSelect } from "./location-select"

const PAGE = 25
const ALL = "__all__"

const KIND_COLOR: Record<string, "green" | "red" | "blue" | "orange" | "grey" | "purple"> = {
  entry: "green",
  adjustment: "orange",
  transfer_out: "blue",
  transfer_in: "blue",
  import: "purple",
  sale: "grey",
}

const formatDate = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso))

/** Historial de movimientos de stock, del mas reciente al mas antiguo. */
export const MovementsTab = ({ locations }: { locations: StockLocationSummary[] }) => {
  const [location, setLocation] = useState(ALL)
  const [page, setPage] = useState(0)
  const { data, isLoading } = useQuery({
    queryKey: ["stock", "movements", location, page],
    queryFn: () => {
      const params = new URLSearchParams({ limit: String(PAGE), offset: String(page * PAGE) })
      if (location !== ALL) {
        params.set("location_id", location)
      }
      return sdk.client.fetch<{ movements: StockMovement[]; count: number }>(`/admin/stock/movements?${params}`)
    },
  })
  const movements = data?.movements ?? []
  const count = data?.count ?? 0

  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-x-2 px-6 py-4">
        <div className="w-64">
          <LocationSelect
            locations={[{ id: ALL, name: "Todos los puntos", partner_point_id: "", is_active: true }, ...locations]}
            value={location}
            onChange={(value) => {
              setLocation(value)
              setPage(0)
            }}
          />
        </div>
      </div>
      <Table>
        <Table.Header>
          <Table.Row>
            <Table.HeaderCell>Fecha</Table.HeaderCell>
            <Table.HeaderCell>Tipo</Table.HeaderCell>
            <Table.HeaderCell>Producto</Table.HeaderCell>
            <Table.HeaderCell>Punto</Table.HeaderCell>
            <Table.HeaderCell className="text-right">Cantidad</Table.HeaderCell>
            <Table.HeaderCell className="text-right">Stock después</Table.HeaderCell>
            <Table.HeaderCell>Nota</Table.HeaderCell>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {movements.map((m) => (
            <Table.Row key={m.id}>
              <Table.Cell className="whitespace-nowrap">{formatDate(m.created_at)}</Table.Cell>
              <Table.Cell>
                <Badge size="2xsmall" color={KIND_COLOR[m.kind] ?? "grey"}>{m.kind_label}</Badge>
              </Table.Cell>
              <Table.Cell>
                <div className="flex flex-col">
                  <span>{m.item_title}</span>
                  <span className="text-ui-fg-subtle txt-compact-xsmall">{m.item_sku}</span>
                </div>
              </Table.Cell>
              <Table.Cell>{m.location_name}</Table.Cell>
              <Table.Cell className={`text-right font-medium ${m.quantity_delta < 0 ? "text-ui-fg-error" : ""}`}>
                {m.quantity_delta > 0 ? `+${m.quantity_delta}` : m.quantity_delta}
              </Table.Cell>
              <Table.Cell className="text-right">{m.quantity_after}</Table.Cell>
              <Table.Cell className="max-w-[240px] truncate">{m.note ?? ""}</Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>
      {(isLoading || !movements.length) && (
        <div className="px-6 py-4">
          <Text size="small" className="text-ui-fg-subtle">{isLoading ? "Cargando…" : "Todavía no hay movimientos."}</Text>
        </div>
      )}
      {count > PAGE && (
        <div className="flex items-center justify-between px-6 py-3">
          <Text size="small" className="text-ui-fg-subtle">
            {page * PAGE + 1}–{Math.min(count, (page + 1) * PAGE)} de {count}
          </Text>
          <div className="flex gap-x-2">
            <Button size="small" variant="secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>Anterior</Button>
            <Button size="small" variant="secondary" disabled={(page + 1) * PAGE >= count} onClick={() => setPage(page + 1)}>Siguiente</Button>
          </div>
        </div>
      )}
    </div>
  )
}
