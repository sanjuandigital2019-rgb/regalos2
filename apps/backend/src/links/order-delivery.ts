import { defineLink } from "@medusajs/framework/utils"
import OrderModule from "@medusajs/medusa/order"
import DeliveryModule from "../modules/delivery"

// Un pedido tiene una entrega, o dos si se divide entre puntos.
export default defineLink(OrderModule.linkable.order, {
  linkable: DeliveryModule.linkable.delivery,
  isList: true,
})
