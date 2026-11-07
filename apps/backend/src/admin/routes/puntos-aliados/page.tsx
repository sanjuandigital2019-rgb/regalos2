import { defineRouteConfig } from "@medusajs/admin-sdk"
import { BuildingStorefront, PencilSquare, Plus } from "@medusajs/icons"
import { Button, Container, Heading, IconButton, StatusBadge, Table, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { summarizeHours } from "../../lib/hours"
import { sdk } from "../../lib/sdk"
import { PartnerPoint } from "../../lib/types"
import { PointForm } from "./point-form"

const PuntosAliadosPage = () => {
  const [editing, setEditing] = useState<PartnerPoint | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const { data, isLoading } = useQuery({
    queryKey: ["partner-points"],
    queryFn: () => sdk.client.fetch<{ partner_points: PartnerPoint[] }>("/admin/partner-points"),
  })
  const points = data?.partner_points ?? []

  const openForm = (point: PartnerPoint | null) => {
    setEditing(point)
    setFormOpen(true)
  }

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div>
          <Heading level="h1">Puntos aliados</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Comercios que guardan stock de la empresa y preparan los pedidos.
          </Text>
        </div>
        <Button size="small" variant="secondary" onClick={() => openForm(null)}>
          <Plus /> Nuevo punto
        </Button>
      </div>
      <Table>
        <Table.Header>
          <Table.Row>
            <Table.HeaderCell>Nombre</Table.HeaderCell>
            <Table.HeaderCell>Dirección</Table.HeaderCell>
            <Table.HeaderCell>Horarios</Table.HeaderCell>
            <Table.HeaderCell className="text-right">Pedidos por franja</Table.HeaderCell>
            <Table.HeaderCell className="text-right">Preparación</Table.HeaderCell>
            <Table.HeaderCell>Estado</Table.HeaderCell>
            <Table.HeaderCell />
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {points.map((point) => (
            <Table.Row key={point.id} className="cursor-pointer" onClick={() => openForm(point)}>
              <Table.Cell className="font-medium">{point.name}</Table.Cell>
              <Table.Cell>{point.stock_location?.address?.address_1 ?? "—"}</Table.Cell>
              <Table.Cell className="max-w-[320px] whitespace-normal">{summarizeHours(point.opening_hours)}</Table.Cell>
              <Table.Cell className="text-right">{point.prep_capacity_per_window}</Table.Cell>
              <Table.Cell className="text-right">{point.prep_time_minutes} min</Table.Cell>
              <Table.Cell>
                <StatusBadge color={point.is_active ? "green" : "grey"}>
                  {point.is_active ? "Activo" : "Inactivo"}
                </StatusBadge>
              </Table.Cell>
              <Table.Cell className="text-right">
                <IconButton size="small" variant="transparent" aria-label={`Editar ${point.name}`}>
                  <PencilSquare />
                </IconButton>
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>
      {(isLoading || !points.length) && (
        <div className="px-6 py-4">
          <Text size="small" className="text-ui-fg-subtle">
            {isLoading ? "Cargando…" : "Todavía no hay puntos aliados."}
          </Text>
        </div>
      )}
      {formOpen && (
        <PointForm
          key={editing?.id ?? "new"}
          point={editing}
          open={formOpen}
          onOpenChange={setFormOpen}
        />
      )}
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Puntos aliados",
  icon: BuildingStorefront,
})

export default PuntosAliadosPage
