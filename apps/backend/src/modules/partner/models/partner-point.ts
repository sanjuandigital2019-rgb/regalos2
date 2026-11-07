import { model } from "@medusajs/framework/utils"
import OpeningHour from "./opening-hour"

/**
 * Punto aliado: comercio asociado que guarda stock de la empresa.
 * El stock en si vive en el modulo de inventario de Medusa (por stock location);
 * aca se guardan los datos operativos que el motor logistico necesita.
 */
const PartnerPoint = model.define("partner_point", {
  id: model.id({ prefix: "ppt" }).primaryKey(),
  name: model.text().searchable(),
  latitude: model.float(),
  longitude: model.float(),
  // Pedidos que el punto puede preparar por franja de entrega
  prep_capacity_per_window: model.number().default(10),
  // Minutos que tarda en armar un pedido desde que lo recibe
  prep_time_minutes: model.number().default(30),
  contact_name: model.text().nullable(),
  contact_phone: model.text().nullable(),
  notes: model.text().nullable(),
  is_active: model.boolean().default(true),
  opening_hours: model.hasMany(() => OpeningHour, {
    mappedBy: "partner_point",
  }),
}).cascades({
  delete: ["opening_hours"],
})

export default PartnerPoint
