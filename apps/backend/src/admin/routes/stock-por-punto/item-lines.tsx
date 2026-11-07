import { Plus, Trash } from "@medusajs/icons"
import { Button, IconButton, Input, Select, Text } from "@medusajs/ui"
import { StockItemRow } from "../../lib/types"

export type ItemLine = {
  inventory_item_id: string
  quantity: string
  mode?: "set" | "add"
}

type Props = {
  items: StockItemRow[]
  lines: ItemLine[]
  onChange: (lines: ItemLine[]) => void
  withMode?: boolean
  /** Muestra al lado de cada item el stock en este punto */
  locationId?: string
}

export const emptyLine = (withMode = false): ItemLine => ({
  inventory_item_id: "",
  quantity: "",
  ...(withMode ? { mode: "add" as const } : {}),
})

/** Lista de productos y cantidades para ingresar, ajustar o transferir. */
export const ItemLines = ({ items, lines, onChange, withMode, locationId }: Props) => {
  const update = (index: number, patch: Partial<ItemLine>) =>
    onChange(lines.map((l, i) => (i === index ? { ...l, ...patch } : l)))

  return (
    <div className="flex flex-col gap-y-3">
      {lines.map((line, index) => {
        const item = items.find((i) => i.id === line.inventory_item_id)
        const level = item && locationId ? item.levels[locationId] : null
        return (
          <div key={index} className="flex flex-col gap-y-1">
            <div className="flex items-center gap-x-2">
              <div className="flex-1">
                <Select
                  value={line.inventory_item_id}
                  onValueChange={(value) => update(index, { inventory_item_id: value })}
                >
                  <Select.Trigger>
                    <Select.Value placeholder="Elegí un producto" />
                  </Select.Trigger>
                  <Select.Content>
                    {items.map((i) => (
                      <Select.Item key={i.id} value={i.id}>
                        {i.title}
                        {i.sku ? ` · ${i.sku}` : ""}
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select>
              </div>
              {withMode && (
                <div className="w-32">
                  <Select
                    value={line.mode}
                    onValueChange={(value) => update(index, { mode: value as "set" | "add" })}
                  >
                    <Select.Trigger>
                      <Select.Value />
                    </Select.Trigger>
                    <Select.Content>
                      <Select.Item value="add">Sumar</Select.Item>
                      <Select.Item value="set">Fijar en</Select.Item>
                    </Select.Content>
                  </Select>
                </div>
              )}
              <div className="w-24">
                <Input
                  type="number"
                  step={1}
                  placeholder="Cant."
                  aria-label="Cantidad"
                  value={line.quantity}
                  onChange={(e) => update(index, { quantity: e.target.value })}
                />
              </div>
              <IconButton
                type="button"
                variant="transparent"
                aria-label="Quitar"
                disabled={lines.length === 1}
                onClick={() => onChange(lines.filter((_, i) => i !== index))}
              >
                <Trash />
              </IconButton>
            </div>
            {level && (
              <Text size="xsmall" className="text-ui-fg-subtle">
                En este punto: {level.stocked} en stock, {level.reserved} reservadas, {level.available} disponibles
              </Text>
            )}
          </div>
        )
      })}
      <div>
        <Button type="button" size="small" variant="secondary" onClick={() => onChange([...lines, emptyLine(withMode)])}>
          <Plus /> Agregar producto
        </Button>
      </div>
    </div>
  )
}

/** Convierte las lineas del formulario en el cuerpo de la API, o un error. */
type ApiItem = { inventory_item_id: string; quantity: number; mode?: "set" | "add" }

export function toApiItems(
  lines: ItemLine[],
  allowNegative: boolean
): { error: string } | { items: ApiItem[] } {
  const filled = lines.filter((l) => l.inventory_item_id || l.quantity)
  if (!filled.length) {
    return { error: "Agregá al menos un producto." }
  }
  for (const line of filled) {
    const quantity = Number(line.quantity)
    if (!line.inventory_item_id) {
      return { error: "Elegí el producto de cada línea." }
    }
    if (!Number.isInteger(quantity) || (!allowNegative && quantity <= 0)) {
      return { error: "Las cantidades tienen que ser números enteros mayores a cero." }
    }
  }
  return {
    items: filled.map((l) => ({
      inventory_item_id: l.inventory_item_id,
      quantity: Number(l.quantity),
      ...(l.mode ? { mode: l.mode } : {}),
    })),
  }
}
