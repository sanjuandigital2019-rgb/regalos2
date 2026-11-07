import { model } from "@medusajs/framework/utils"
import { StockMovementKind } from "../stock/types"

/**
 * Historial de movimientos de stock por punto: ingresos, ajustes,
 * transferencias, importaciones y ventas.
 */
const StockMovement = model
  .define("stock_movement", {
    id: model.id({ prefix: "smov" }).primaryKey(),
    inventory_item_id: model.text(),
    stock_location_id: model.text(),
    kind: model.enum(StockMovementKind),
    quantity_delta: model.number(),
    // Stock del punto despues del movimiento
    quantity_after: model.number(),
    // Agrupa movimientos de una misma operacion (transferencia, planilla)
    reference: model.text().nullable(),
    note: model.text().nullable(),
    actor_id: model.text().nullable(),
  })
  .indexes([
    { on: ["stock_location_id"] },
    { on: ["inventory_item_id"] },
    { on: ["reference"] },
  ])

export default StockMovement
