import { QuantityMode, StockCsvRow } from "../../modules/partner/stock"
import { StockContext } from "./steps/load-stock-context"

const normalize = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")

/** Traduce sku y nombre de punto a ids; todas las filas tienen que resolverse. */
export function resolveImportRows(rows: StockCsvRow[], context: StockContext) {
  const errors: string[] = []
  const items: { inventory_item_id: string; location_id: string; mode: QuantityMode; quantity: number }[] = []
  const seen = new Set<string>()

  for (const row of rows) {
    const itemId = context.sku_index[row.sku]
    const location = context.locations.find(
      (l) => l.id === row.location || normalize(l.name) === normalize(row.location)
    )
    if (!itemId) {
      errors.push(`Línea ${row.line}: no existe un producto con sku "${row.sku}".`)
    }
    if (!location) {
      errors.push(`Línea ${row.line}: no existe el punto "${row.location}".`)
    }
    if (!itemId || !location) {
      continue
    }
    const key = `${itemId}|${location.id}`
    if (row.mode === "set" && seen.has(key)) {
      errors.push(`Línea ${row.line}: el sku "${row.sku}" ya aparece para ${location.name}.`)
      continue
    }
    seen.add(key)
    items.push({ inventory_item_id: itemId, location_id: location.id, mode: row.mode, quantity: row.quantity })
  }
  return { items, errors }
}
