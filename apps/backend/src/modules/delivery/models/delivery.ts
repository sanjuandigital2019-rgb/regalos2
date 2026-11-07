import { model } from "@medusajs/framework/utils"
import { DeliveryStatus } from "../types"
import DeliveryEvent from "./delivery-event"

/**
 * Entrega de un pedido desde un punto aliado. Es la ficha que ve el Guardian.
 * Un pedido normalmente tiene una entrega; si se divide entre dos puntos, dos.
 */
const Delivery = model.define("delivery", {
  id: model.id({ prefix: "dlv" }).primaryKey(),
  // Pedido de Medusa al que pertenece (una entrega por pedido y punto)
  order_id: model.text(),
  order_display_id: model.number().nullable(),
  // Foto de lo que hay que preparar: productos, contenido de las cajas y mensajes
  items: model.json(),
  status: model.enum(DeliveryStatus).default(DeliveryStatus.RECEIVED),
  // Estado al que vuelve cuando se resuelve un Problema
  previous_status: model.enum(DeliveryStatus).nullable(),

  // Punto de retiro (stock location de Medusa) y copia de sus datos
  stock_location_id: model.text(),
  pickup_name: model.text(),
  pickup_address: model.text().nullable(),

  // Fecha y franja de entrega, en hora local
  scheduled_date: model.text(),
  window_starts_at: model.text(),
  window_ends_at: model.text(),

  // Destino
  recipient_name: model.text(),
  recipient_phone: model.text().nullable(),
  address: model.json(),
  latitude: model.float().nullable(),
  longitude: model.float().nullable(),
  special_instructions: model.text().nullable(),

  // Costos: estimado por el motor y real cargado por el Guardian
  currency_code: model.text(),
  distance_km: model.float().nullable(),
  estimated_cost: model.bigNumber(),
  actual_cost: model.bigNumber().nullable(),

  // Mensajeria usada y seguimiento
  carrier_name: model.text().nullable(),
  tracking_url: model.text().nullable(),
  problem_reason: model.text().nullable(),
  guardian_user_id: model.text().nullable(),

  events: model.hasMany(() => DeliveryEvent, { mappedBy: "delivery" }),
})
  .indexes([
    { on: ["order_id"] },
    { on: ["status"] },
    { on: ["scheduled_date"] },
    { on: ["stock_location_id"] },
  ])
  .cascades({
    delete: ["events"],
  })

export default Delivery
