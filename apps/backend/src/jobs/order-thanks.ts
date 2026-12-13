import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { isDueForThanks, THANKS_AFTER_MS, THANKS_GIVE_UP_MS } from "../modules/gifting/post-purchase"

const BATCH = 200

/**
 * Cada hora manda el agradecimiento a quienes compraron hace más de 24 horas.
 * Si es la primera compra de esa persona, el mismo mail trae la bienvenida a RegalarIA.
 * Solo marca el pedido como agradecido si el email salió, así que sin emails configurados no se pierde ninguno.
 */
export default async function orderThanksJob(container: MedusaContainer) {
  if (!process.env.RESEND_API_KEY) {
    return
  }
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const notifications = container.resolve(Modules.NOTIFICATION)
  const orders = container.resolve(Modules.ORDER)
  const now = Date.now()

  // Por lotes: con muchos pedidos no se cargan todos juntos ni se deja ninguno afuera
  for (let skip = 0; ; skip += BATCH) {
    const { data: candidates } = await query.graph({
      entity: "order",
      fields: ["id", "display_id", "email", "status", "created_at", "metadata", "billing_address.first_name"],
      filters: {
        created_at: {
          $gte: new Date(now - THANKS_GIVE_UP_MS).toISOString(),
          $lte: new Date(now - THANKS_AFTER_MS).toISOString(),
        },
      },
      pagination: { skip, take: BATCH, order: { created_at: "ASC", id: "ASC" } },
    })

    for (const order of candidates) {
      if (!isDueForThanks(order as Parameters<typeof isDueForThanks>[0], now)) continue
      try {
        // Primera compra: no hay pedidos anteriores con el mismo email
        const { data: earlier } = await query.graph({
          entity: "order",
          fields: ["id"],
          filters: { email: order.email!, created_at: { $lt: order.created_at as unknown as string } },
          pagination: { take: 1 },
        })
        await notifications.createNotifications({
          to: order.email!,
          channel: "email",
          template: "order-thanks",
          data: {
            display_id: order.display_id ?? order.id,
            customer_name: order.billing_address?.first_name ?? null,
            welcome: earlier.length === 0,
            storefront_url: process.env.STOREFRONT_URL,
          },
        })
        await orders.updateOrders([
          { id: order.id, metadata: { ...(order.metadata ?? {}), thanks_sent_at: new Date().toISOString() } },
        ])
      } catch (error) {
        logger.error(`No se pudo mandar el agradecimiento del pedido ${order.display_id}: ${(error as Error).message}`)
      }
    }
    if (candidates.length < BATCH) break
  }
}

export const config = {
  name: "order-thanks",
  schedule: "0 * * * *",
}
