import { Badge, IconButton, Input, Switch, Table, Text, Tooltip } from "@medusajs/ui"
import { Adjustments } from "@medusajs/icons"
import { useState } from "react"
import { StockItemRow } from "../../lib/types"
import { useStockOverview } from "./use-stock"

/** Matriz de stock: un producto por fila y un punto por columna. */
export const StockTab = ({ onThreshold }: { onThreshold: (item: StockItemRow) => void }) => {
  const [q, setQ] = useState("")
  const [lowOnly, setLowOnly] = useState(false)
  const { data, isLoading } = useStockOverview({ q, lowOnly })
  const locations = data?.locations ?? []
  const items = data?.items ?? []

  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between gap-x-4 px-6 py-4">
        <Input
          type="search"
          size="small"
          className="max-w-xs"
          placeholder="Buscar por nombre o sku"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <div className="flex items-center gap-x-2">
          <Switch id="low-only" checked={lowOnly} onCheckedChange={setLowOnly} />
          <label htmlFor="low-only" className="txt-compact-small">Solo bajo el mínimo</label>
        </div>
      </div>
      <div className="overflow-x-auto">
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Producto</Table.HeaderCell>
              {locations.map((l) => (
                <Table.HeaderCell key={l.id} className="text-right">
                  {l.name}
                  {!l.is_active && <span className="text-ui-fg-muted"> (inactivo)</span>}
                </Table.HeaderCell>
              ))}
              <Table.HeaderCell className="text-right">Total</Table.HeaderCell>
              <Table.HeaderCell />
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {items.map((item) => {
              const total = locations.reduce((acc, l) => acc + (item.levels[l.id]?.available ?? 0), 0)
              return (
                <Table.Row key={item.id}>
                  <Table.Cell>
                    <div className="flex flex-col">
                      <span className="font-medium">{item.title}</span>
                      <span className="text-ui-fg-subtle txt-compact-xsmall">{item.sku ?? "sin sku"}</span>
                    </div>
                  </Table.Cell>
                  {locations.map((l) => {
                    const level = item.levels[l.id]
                    const tip = [
                      `En stock: ${level.stocked}`,
                      `Reservado por pedidos: ${level.reserved}`,
                      level.min_quantity !== null ? `Mínimo: ${level.min_quantity} · Objetivo: ${level.target_quantity}` : "Sin mínimo",
                    ].join(" · ")
                    return (
                      <Table.Cell key={l.id} className="text-right">
                        <Tooltip content={tip}>
                          <span className="inline-flex items-center gap-x-1">
                            {level.low && l.is_active ? (
                              <Badge size="2xsmall" color="red">{level.available}</Badge>
                            ) : (
                              <span className={level.available === 0 ? "text-ui-fg-muted" : ""}>{level.available}</span>
                            )}
                            {level.reserved > 0 && (
                              <span className="text-ui-fg-subtle txt-compact-xsmall">(+{level.reserved} res.)</span>
                            )}
                          </span>
                        </Tooltip>
                      </Table.Cell>
                    )
                  })}
                  <Table.Cell className="text-right font-medium">{total}</Table.Cell>
                  <Table.Cell className="text-right">
                    <Tooltip content="Mínimo y objetivo de reposición">
                      <IconButton size="small" variant="transparent" aria-label="Reposición" onClick={() => onThreshold(item)}>
                        <Adjustments />
                      </IconButton>
                    </Tooltip>
                  </Table.Cell>
                </Table.Row>
              )
            })}
          </Table.Body>
        </Table>
      </div>
      {(isLoading || !items.length) && (
        <div className="px-6 py-4">
          <Text size="small" className="text-ui-fg-subtle">
            {isLoading ? "Cargando…" : lowOnly ? "No hay productos bajo el mínimo." : "No hay productos con ese nombre o sku."}
          </Text>
        </div>
      )}
      <div className="px-6 py-3">
        <Text size="xsmall" className="text-ui-fg-subtle">
          Se muestra lo disponible: stock menos lo reservado por pedidos en curso. En rojo, lo que está bajo el mínimo.
        </Text>
      </div>
    </div>
  )
}
