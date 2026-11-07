import { model } from "@medusajs/framework/utils"

/**
 * Franja horaria de entrega que el cliente elige al comprar.
 */
const DeliveryWindow = model.define("delivery_window", {
  id: model.id({ prefix: "dwin" }).primaryKey(),
  label: model.text(),
  starts_at: model.text(),
  ends_at: model.text(),
  sort_order: model.number().default(0),
  is_active: model.boolean().default(true),
})

export default DeliveryWindow
