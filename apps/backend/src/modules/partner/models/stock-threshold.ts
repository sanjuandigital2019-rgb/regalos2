import { model } from "@medusajs/framework/utils"

/**
 * Umbral de reposicion: cuando el disponible de un item en un punto baja del
 * minimo, aparece en Reposicion y se avisa en el admin. Sin punto, aplica a
 * todos los puntos que no tengan uno propio.
 */
const StockThreshold = model
  .define("stock_threshold", {
    id: model.id({ prefix: "sthr" }).primaryKey(),
    inventory_item_id: model.text(),
    stock_location_id: model.text().nullable(),
    min_quantity: model.number(),
    target_quantity: model.number(),
  })
  .indexes([{ on: ["inventory_item_id"] }])

export default StockThreshold
