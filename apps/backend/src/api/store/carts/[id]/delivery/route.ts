import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { setCartDeliveryWorkflow } from "../../../../../workflows/cart-delivery"

/**
 * POST /store/carts/:id/delivery
 * Calcula el envio con la direccion, el dia y la franja guardados en el carrito
 * y lo deja puesto. Responde 200 con { delivery } si se puede entregar; si no,
 * 422 con el motivo y, cuando la hay, la proxima entrega posible.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const { result } = await setCartDeliveryWorkflow(req.scope).run({ input: { cart_id: req.params.id } })
  if (!result.ok) {
    return res
      .status(422)
      .json({ type: "not_allowed", code: result.code, message: result.message, next_available: result.next_available })
  }
  res.json({
    delivery: {
      amount: result.quote.total,
      currency_code: result.quote.currency_code,
      distance_km: result.quote.distance_km,
      date: result.date,
      window: result.window,
      asap: result.asap,
      slot_label: result.quote.slot_label,
      formatted_address: result.formatted_address,
    },
  })
}
