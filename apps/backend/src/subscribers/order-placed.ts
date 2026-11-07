import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { OrderEmailData } from "../modules/resend/templates"

/** Manda el email de confirmacion cuando entra un pedido (si hay emails configurados). */
export default async function orderPlacedHandler({ event, container }: SubscriberArgs<{ id: string }>) {
  if (!process.env.RESEND_API_KEY) {
    return
  }
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const {
    data: [order],
  } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "display_id",
      "email",
      "currency_code",
      "total",
      "shipping_total",
      "shipping_address.first_name",
      "shipping_address.address_1",
      "shipping_address.city",
      "items.title",
      "items.product_title",
      "items.quantity",
      "items.detail.quantity",
      "items.unit_price",
      "items.metadata",
    ],
    filters: { id: event.data.id },
  })
  if (!order?.email) {
    return
  }

  const data: OrderEmailData = {
    display_id: order.display_id ?? order.id,
    currency_code: order.currency_code,
    total: Number(order.total),
    shipping_total: Number(order.shipping_total),
    customer_name: order.shipping_address?.first_name,
    items: (order.items ?? []).filter(Boolean).map((item) => ({
      title: item!.product_title ?? item!.title,
      quantity: Number(item!.quantity ?? (item as unknown as { detail?: { quantity?: number } }).detail?.quantity ?? 1),
      unit_price: Number(item!.unit_price),
      gift_message: (item!.metadata?.gift_message as string | undefined) ?? null,
    })),
    delivery: order.shipping_address
      ? { address: [order.shipping_address.address_1, order.shipping_address.city].filter(Boolean).join(", ") }
      : null,
    storefront_url: process.env.STOREFRONT_URL,
  }

  try {
    await container.resolve(Modules.NOTIFICATION).createNotifications({
      to: order.email,
      channel: "email",
      template: "order-placed",
      data: data as unknown as Record<string, unknown>,
    })
  } catch (error) {
    // Un email que falla no tiene que afectar al pedido
    logger.error(`No se pudo enviar el email del pedido ${order.display_id}: ${(error as Error).message}`)
  }
}

export const config: SubscriberConfig = { event: "order.placed" }
