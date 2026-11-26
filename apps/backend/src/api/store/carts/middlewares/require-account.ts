import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { accountRequiredToBuy } from "../../../../lib/sale-rules"

/**
 * POST /store/carts/:id/complete: para pagar hay que haber ingresado con una
 * cuenta (Google o email). Se puede explorar y armar el carrito sin cuenta.
 */
export async function requireAccountToComplete(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  if (!accountRequiredToBuy()) {
    return next()
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [cart],
  } = await query.graph({
    entity: "cart",
    fields: ["id", "customer.has_account"],
    filters: { id: req.params.id },
  })
  // Un carrito que no existe lo rechaza la ruta con su propio error
  if (!cart || (cart as { customer?: { has_account?: boolean } | null }).customer?.has_account) {
    return next()
  }

  return res.status(401).json({
    type: "unauthorized",
    message: "Para pagar tenés que ingresar con tu cuenta.",
  })
}
