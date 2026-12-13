import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { TEST_PAYMENT_MESSAGE, TEST_PAYMENT_PROVIDER, testPaymentAllowed } from "../../../../lib/sale-rules"

/**
 * POST /store/carts/:id/complete: en produccion un carrito con el pago de prueba
 * no se convierte en pedido. Es la segunda barrera, por si la sesion se creo antes.
 */
export async function blockTestPaymentOnComplete(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  if (testPaymentAllowed()) {
    return next()
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [cart],
  } = await query.graph({
    entity: "cart",
    fields: ["id", "payment_collection.payment_sessions.provider_id"],
    filters: { id: req.params.id },
  })
  const sessions =
    (cart as { payment_collection?: { payment_sessions?: ({ provider_id?: string } | null)[] } | null } | undefined)
      ?.payment_collection?.payment_sessions ?? []
  if (sessions.some((s) => s?.provider_id === TEST_PAYMENT_PROVIDER)) {
    return res.status(400).json({ type: "invalid_data", message: TEST_PAYMENT_MESSAGE })
  }
  next()
}
