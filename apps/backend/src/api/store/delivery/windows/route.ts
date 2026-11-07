import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { DELIVERY_MODULE } from "../../../../modules/delivery"
import DeliveryModuleService from "../../../../modules/delivery/service"

/** GET /store/delivery/windows: franjas de entrega que puede elegir el cliente. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const deliveryService: DeliveryModuleService = req.scope.resolve(DELIVERY_MODULE)
  const windows = await deliveryService.listDeliveryWindows(
    { is_active: true },
    { select: ["id", "label", "starts_at", "ends_at"], order: { sort_order: "ASC" } }
  )

  res.json({ windows })
}
