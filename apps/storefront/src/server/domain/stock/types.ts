/** Tipos de movimiento de stock que quedan en el historial de cada punto. */
export const StockMovementKind = {
  ENTRY: "entry", // Ingreso de mercaderia
  ADJUSTMENT: "adjustment", // Ajuste manual (conteo, rotura, perdida)
  TRANSFER_OUT: "transfer_out", // Sale hacia otro punto
  TRANSFER_IN: "transfer_in", // Llega desde otro punto
  IMPORT: "import", // Carga por planilla
  SALE: "sale", // Venta despachada
} as const

export type StockMovementKind = (typeof StockMovementKind)[keyof typeof StockMovementKind]

export const STOCK_MOVEMENT_LABELS: Record<StockMovementKind, string> = {
  entry: "Ingreso",
  adjustment: "Ajuste",
  transfer_out: "Transferencia (salida)",
  transfer_in: "Transferencia (entrada)",
  import: "Importación",
  sale: "Venta",
}

export type LevelSnapshot = {
  inventory_item_id: string
  location_id: string
  stocked_quantity: number
  reserved_quantity: number
}

export type StockChange = {
  inventory_item_id: string
  location_id: string
  delta: number
}

export type QuantityMode = "set" | "add"

export type StockPlan = {
  changes: StockChange[]
  errors: string[]
}
