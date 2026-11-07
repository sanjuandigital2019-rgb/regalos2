import { Button, Table, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { sdk } from "../../lib/sdk"
import { ReplenishmentLine } from "../../lib/types"

/** Productos bajo el minimo en cada punto, con la cantidad sugerida. */
export const ReplenishmentTab = ({ onRegister }: { onRegister: (line: ReplenishmentLine) => void }) => {
  const { data, isLoading } = useQuery({
    queryKey: ["stock", "replenishment"],
    queryFn: () => sdk.client.fetch<{ lines: ReplenishmentLine[] }>("/admin/stock/replenishment"),
  })
  const lines = data?.lines ?? []

  return (
    <div className="flex flex-col">
      <Table>
        <Table.Header>
          <Table.Row>
            <Table.HeaderCell>Producto</Table.HeaderCell>
            <Table.HeaderCell>Punto</Table.HeaderCell>
            <Table.HeaderCell className="text-right">Disponible</Table.HeaderCell>
            <Table.HeaderCell className="text-right">Mínimo</Table.HeaderCell>
            <Table.HeaderCell className="text-right">Objetivo</Table.HeaderCell>
            <Table.HeaderCell className="text-right">A reponer</Table.HeaderCell>
            <Table.HeaderCell />
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {lines.map((line) => (
            <Table.Row key={`${line.inventory_item_id}-${line.location_id}`}>
              <Table.Cell>
                <div className="flex flex-col">
                  <span className="font-medium">{line.title}</span>
                  <span className="text-ui-fg-subtle txt-compact-xsmall">{line.sku}</span>
                </div>
              </Table.Cell>
              <Table.Cell>{line.location_name}</Table.Cell>
              <Table.Cell className="text-right">{line.available}</Table.Cell>
              <Table.Cell className="text-right">{line.min_quantity}</Table.Cell>
              <Table.Cell className="text-right">{line.target_quantity}</Table.Cell>
              <Table.Cell className="text-right font-medium">{line.suggested}</Table.Cell>
              <Table.Cell className="text-right">
                <Button size="small" variant="secondary" onClick={() => onRegister(line)}>
                  Registrar ingreso
                </Button>
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>
      {(isLoading || !lines.length) && (
        <div className="px-6 py-4">
          <Text size="small" className="text-ui-fg-subtle">
            {isLoading
              ? "Cargando…"
              : "Nada para reponer. Los productos aparecen acá cuando bajan del mínimo que les definas."}
          </Text>
        </div>
      )}
    </div>
  )
}
