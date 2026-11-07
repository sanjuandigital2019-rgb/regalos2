import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createDeliveryForOrderWorkflow } from "../workflows/deliveries/create-delivery-for-order"

/** Pedido nuevo: se crea la ficha de entrega y se avisa a los Guardianes en la campana. */
export default async function orderPlacedDeliveryHandler({ event, container }: SubscriberArgs<{ id: string }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  try {
    const { result: delivery } = await createDeliveryForOrderWorkflow(container).run({
      input: { order_id: event.data.id },
    })
    await container.resolve(Modules.NOTIFICATION).createNotifications({
      to: "",
      channel: "feed",
      template: "admin-ui",
      data: {
        title: `Pedido nuevo #${delivery.order_display_id ?? ""} para preparar`,
        description: `Retiro en ${delivery.pickup_name} · entrega ${delivery.scheduled_date} · ${delivery.recipient_name}. Verlo en Entregas.`,
      },
    })
  } catch (error) {
    // Si falla, el pedido queda igual; se registra para que alguien lo cree a mano
    logger.error(`No se pudo crear la entrega del pedido ${event.data.id}: ${(error as Error).message}`)
  }
}

export const config: SubscriberConfig = { event: "order.placed" }
