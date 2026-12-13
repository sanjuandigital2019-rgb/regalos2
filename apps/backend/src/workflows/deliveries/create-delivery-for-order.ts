import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { createDeliveryForOrderStep } from "./steps/create-delivery"
import { moveReservationsToPointStep } from "./steps/move-reservations"

/** Ficha de entrega del pedido, con el stock reservado en el punto que despacha. */
export const createDeliveryForOrderWorkflow = createWorkflow(
  "create-delivery-for-order",
  (input: { order_id: string }) => {
    const delivery = createDeliveryForOrderStep(input)
    moveReservationsToPointStep(
      transform({ input, delivery }, ({ input, delivery }) => ({
        order_id: input.order_id,
        location_id: delivery.stock_location_id,
      }))
    )
    return new WorkflowResponse(delivery)
  }
)
