import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, QueryContext } from "@medusajs/framework/utils"

import { isBelowSingleMinimum, minSingleItemPrice, singleMinimumMessage } from "../../../../lib/sale-rules"

/**
 * POST /store/carts/:id/line-items: no deja agregar suelto un producto que
 * cuesta menos que el minimo. Lo que va dentro de una caja entra por
 * /store/carts/:id/gift-box, que no pasa por aca.
 */
export async function enforceSingleItemMinimum(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const min = minSingleItemPrice()
  const variantId = (req.body as { variant_id?: unknown } | undefined)?.variant_id
  if (!min || typeof variantId !== "string") {
    return next()
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [cart],
  } = await query.graph({
    entity: "cart",
    fields: ["id", "region_id", "currency_code"],
    filters: { id: req.params.id },
  })
  if (!cart) {
    return next()
  }

  const {
    data: [variant],
  } = await query.graph({
    entity: "product_variant",
    fields: ["id", "product.metadata", "calculated_price.calculated_amount"],
    filters: { id: variantId },
    context: {
      calculated_price: QueryContext({ region_id: cart.region_id, currency_code: cart.currency_code }),
    },
  })
  if (!variant) {
    return next()
  }

  const amount = (variant as { calculated_price?: { calculated_amount?: unknown } | null }).calculated_price
    ?.calculated_amount
  const kind = (variant as { product?: { metadata?: Record<string, unknown> | null } | null }).product?.metadata
    ?.gift_kind
  const blocked = isBelowSingleMinimum({
    price: amount == null ? null : Number(amount),
    kind: typeof kind === "string" ? kind : null,
    min,
  })
  if (blocked) {
    return res.status(400).json({ type: "invalid_data", message: singleMinimumMessage(min) })
  }
  next()
}
