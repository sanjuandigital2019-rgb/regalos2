import { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { DELIVERY_MODULE } from "../modules/delivery"
import DeliveryModuleService from "../modules/delivery/service"
import { createDeliveryForOrderWorkflow } from "../workflows/deliveries/create-delivery-for-order"

/**
 * Crea la ficha de entrega de los pedidos que no la tienen (por ejemplo, los
 * anteriores a este panel o uno cuya creacion fallo).
 *
 *   pnpm exec medusa exec ./src/scripts/crear-entregas-faltantes.ts
 */
export default async function crearEntregasFaltantes({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const deliveryService: DeliveryModuleService = container.resolve(DELIVERY_MODULE)

  const { data: orders } = await query.graph({ entity: "order", fields: ["id", "display_id", "status"] })
  let created = 0
  for (const order of orders) {
    if (order.status === "canceled") {
      continue
    }
    const [existing] = await deliveryService.listDeliveries({ order_id: order.id }, { take: 1 })
    if (!existing) {
      await createDeliveryForOrderWorkflow(container).run({ input: { order_id: order.id } })
      created++
      logger.info(`Entrega creada para el pedido #${order.display_id}`)
    }
  }
  logger.info(`Listo: ${created} entregas creadas.`)
}
