/**
 * Si un producto se puede comprar ahora, para el filtro "Solo con stock" del
 * catalogo. Un producto tiene stock si alguna variante no maneja inventario,
 * acepta pedidos sin stock o tiene unidades libres (stock menos reservas) en
 * todos sus items de inventario.
 */

/** Lo que se lee de cada variante para saber su stock. */
export const STOCK_GRAPH_FIELDS = [
  "variants.manage_inventory",
  "variants.allow_backorder",
  "variants.inventory_items.required_quantity",
  "variants.inventory_items.inventory.location_levels.stocked_quantity",
  "variants.inventory_items.inventory.location_levels.reserved_quantity",
]

type LocationLevel = {
  stocked_quantity?: number | string | null
  reserved_quantity?: number | string | null
} | null

export type StockVariant = {
  manage_inventory?: boolean | null
  allow_backorder?: boolean | null
  inventory_items?:
    | ({
        required_quantity?: number | null
        inventory?: { location_levels?: LocationLevel[] | null } | null
      } | null)[]
    | null
} | null

const num = (value: unknown) => {
  const n = Number(value ?? 0)
  return Number.isFinite(n) ? n : 0
}

/** Unidades de la variante que se pueden vender ahora. */
function sellableUnits(variant: NonNullable<StockVariant>): number {
  const items = (variant.inventory_items ?? []).filter(Boolean)
  if (!items.length) {
    return 0
  }
  return Math.min(
    ...items.map((item) => {
      const free = (item!.inventory?.location_levels ?? []).reduce(
        (sum, level) => sum + Math.max(0, num(level?.stocked_quantity) - num(level?.reserved_quantity)),
        0
      )
      const required = Math.max(1, num(item!.required_quantity) || 1)
      return Math.floor(free / required)
    })
  )
}

export function productInStock(variants: StockVariant[] | null | undefined): boolean {
  return (variants ?? []).some((variant) => {
    if (!variant) return false
    if (variant.manage_inventory === false || variant.allow_backorder) return true
    return sellableUnits(variant) > 0
  })
}
