import { model } from "@medusajs/framework/utils"

/**
 * Tamano de caja para el armador de regalos. La caja fisica es un producto
 * del catalogo (con precio y stock propios); aca se guardan sus reglas.
 */
const BoxSize = model.define("gift_box_size", {
  id: model.id({ prefix: "gbox" }).primaryKey(),
  code: model.text().unique(),
  name: model.text(),
  description: model.text().nullable(),
  // Cantidad maxima de productos (sin contar extras ni tarjeta)
  max_items: model.number(),
  // Cantidad maxima de extras (globos, envoltorio especial, etc.)
  max_extras: model.number().default(3),
  // Largo maximo del mensaje de la tarjeta
  max_message_length: model.number().default(300),
  sort_order: model.number().default(0),
  is_active: model.boolean().default(true),
})

export default BoxSize
