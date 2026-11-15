import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { DELIVERY_MODULE } from "../modules/delivery"
import DeliveryModuleService from "../modules/delivery/service"
import { orderFullyDelivered } from "../modules/gifting/post-purchase"

/**
 * El Guardián marcó una entrega como entregada: se avisa al comprador que su regalo llegó.
 * En un pedido dividido entre dos puntos se avisa recién cuando llegaron las dos.
 */
export default async function deliveryDeliveredHandler({ event, container }: SubscriberArgs<{ delivery_id: string }>) {
  if (!process.env.RESEND_API_KEY) {
    return
  }
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const deliveryService: DeliveryModuleService = container.resolve(DELIVERY_MODULE)

  try {
    const delivery = await deliveryService.retrieveDelivery(event.data.delivery_id)
    const siblings = await deliveryService.listDeliveries({ order_id: delivery.order_id })
    if (!orderFullyDelivered(siblings)) {
      return
    }

    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const {
      data: [order],
    } = await query.graph({
      entity: "order",
      fields: ["id", "display_id", "email", "metadata", "shipping_address.first_name", "billing_address.first_name"],
      filters: { id: delivery.order_id },
    })
    if (!order?.email || order.metadata?.delivered_email_sent_at) {
      return
    }

    await container.resolve(Modules.NOTIFICATION).createNotifications({
      to: order.email,
      channel: "email",
      template: "order-delivered",
      data: {
        display_id: order.display_id ?? order.id,
        customer_name: order.billing_address?.first_name ?? null,
        recipient_name: delivery.recipient_name,
        storefront_url: process.env.STOREFRONT_URL,
      },
    })
    await container.resolve(Modules.ORDER).updateOrders([
      { id: order.id, metadata: { ...(order.metadata ?? {}), delivered_email_sent_at: new Date().toISOString() } },
    ])
  } catch (error) {
    // Un email que falla no tiene que afectar a la entrega
    logger.error(`No se pudo avisar la entrega ${event.data.delivery_id}: ${(error as Error).message}`)
  }
}

export const config: SubscriberConfig = { event: "delivery.delivered" }
