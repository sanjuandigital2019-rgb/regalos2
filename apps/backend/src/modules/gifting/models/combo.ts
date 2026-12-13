import { model } from "@medusajs/framework/utils"

/**
 * Combo listo para regalar en la Experiencia: un conjunto de productos (por
 * handle) en una caja de cierto tamano y terminacion, pensado para un publico.
 * El precio no se guarda: es la suma de los productos y la caja de ese momento.
 */
const GiftCombo = model.define("gift_combo", {
  id: model.id({ prefix: "gcmb" }).primaryKey(),
  code: model.text().unique(),
  name: model.text(),
  // Publico de la Experiencia: ninos, mujer, hombre, adultos o para-vos
  audience: model.text(),
  description: model.text().nullable(),
  // Etiqueta chiquita de la tarjeta ("El mas pedido", "Nuevo")
  badge: model.text().nullable(),
  // Codigo del tamano de caja (S, M, L)
  box_size_code: model.text(),
  // Terminacion de la caja: ciruela o marfil
  finish: model.text().default("ciruela"),
  // Handles de los productos, en orden
  items: model.json(),
  sort_order: model.number().default(0),
  is_active: model.boolean().default(true),
})

export default GiftCombo
