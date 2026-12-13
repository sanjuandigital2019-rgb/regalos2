import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { TEST_PAYMENT_MESSAGE, TEST_PAYMENT_PROVIDER, testPaymentAllowed } from "../../../../lib/sale-rules"

/**
 * POST /store/payment-collections/:id/payment-sessions: en produccion no se puede
 * elegir el pago de prueba, aunque alguien lo agregue por error a la region.
 */
export function blockTestPaymentSession(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const providerId = (req.body as { provider_id?: unknown } | undefined)?.provider_id
  if (!testPaymentAllowed() && providerId === TEST_PAYMENT_PROVIDER) {
    return res.status(400).json({ type: "invalid_data", message: TEST_PAYMENT_MESSAGE })
  }
  next()
}
