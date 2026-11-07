import { model } from "@medusajs/framework/utils"
import { DeliveryStatus } from "../types"
import Delivery from "./delivery"

/**
 * Historial de cambios de estado de una entrega.
 */
const DeliveryEvent = model.define("delivery_event", {
  id: model.id({ prefix: "dlvev" }).primaryKey(),
  from_status: model.enum(DeliveryStatus).nullable(),
  to_status: model.enum(DeliveryStatus),
  note: model.text().nullable(),
  actor_id: model.text().nullable(),
  delivery: model.belongsTo(() => Delivery, { mappedBy: "events" }),
})

export default DeliveryEvent
