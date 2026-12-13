import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { DELIVERY_MODULE } from "../modules/delivery"
import { localNow } from "../modules/delivery/engine/local-time"
import DeliveryModuleService from "../modules/delivery/service"
import { changeDeliveryStatusWorkflow } from "../workflows/deliveries/change-delivery-status"

const BATCH = 100

/**
 * Los regalos programados pasan a "Pedido recibido" el dia de su entrega, asi
 * aparecen en la cola de trabajo de los Guardianes. Corre cada 30 minutos para
 * no depender de un unico horario: si el servidor estuvo apagado a medianoche,
 * se pone al dia en la siguiente pasada. Cambiar un estado ya cambiado no se repite.
 */
export default async function activateScheduledDeliveriesJob(container: MedusaContainer) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const deliveries: DeliveryModuleService = container.resolve(DELIVERY_MODULE)
  const today = localNow().date

  let moved = 0
  // Cada pasada toma las que siguen programadas: las que ya se movieron salen del filtro
  for (;;) {
    const due = await deliveries.listDeliveries(
      { status: "scheduled", scheduled_date: { $lte: today } },
      { select: ["id"], take: BATCH, order: { scheduled_date: "ASC" } }
    )
    if (!due.length) break
    let progressed = 0
    for (const d of due) {
      try {
        await changeDeliveryStatusWorkflow(container).run({
          input: { delivery_id: d.id, to: "received", note: "Llegó el día de la entrega" },
        })
        moved++
        progressed++
      } catch (e) {
        logger.error(`No se pudo activar la entrega ${d.id}: ${(e as Error).message}`)
      }
    }
    // Si ninguna avanzo, no se insiste en un bucle sin fin
    if (!progressed || due.length < BATCH) break
  }
  if (moved) {
    logger.info(`Entregas programadas que pasan a hoy: ${moved}`)
  }
}

export const config = {
  name: "activate-scheduled-deliveries",
  schedule: "*/30 * * * *",
}
