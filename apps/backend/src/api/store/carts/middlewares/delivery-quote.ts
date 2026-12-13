import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { readDeliveryChoice } from "../../../../lib/delivery-choice"
import { QuotePayload, readQuote } from "../../../../lib/delivery-quote-token"
import { addressHash } from "../../../../lib/geocode"
import { setCartDeliveryWorkflow } from "../../../../workflows/cart-delivery"

export const NO_QUOTE_MESSAGE = "Falta calcular el envío. Volvé al paso de entrega."
export const CHANGED_MESSAGE = "Cambiaste la dirección, el día o la franja. Volvé a calcular el envío."

const money = (amount: number) =>
  new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(amount)

type CartQuoteState = {
  quote: QuotePayload | null
  matches: boolean
}

/** La cotizacion firmada del carrito y si sigue valiendo para su direccion y entrega actuales. */
async function quoteState(req: MedusaRequest, cartId: string): Promise<CartQuoteState | null> {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [cart],
  } = await query.graph({
    entity: "cart",
    fields: ["id", "metadata", "shipping_address.*", "shipping_methods.data"],
    filters: { id: cartId },
  })
  if (!cart) return null
  const quote =
    (cart.shipping_methods ?? [])
      .map((m) => readQuote((m?.data as Record<string, unknown> | null)?.quote, null))
      .find((q) => q?.cart_id === cart.id) ?? null
  if (!quote) return { quote: null, matches: false }

  const choice = readDeliveryChoice(cart.metadata as Record<string, unknown> | null)
  const sameAddress = quote.address_hash === addressHash(cart.shipping_address)
  const sameSlot = quote.asap
    ? !choice.date && !choice.window
    : (choice.date ?? quote.date) === quote.date &&
      (!choice.window ||
        (choice.window.starts_at === quote.window.starts_at && choice.window.ends_at === quote.window.ends_at))
  return { quote, matches: sameAddress && sameSlot }
}

const conflict = (res: MedusaResponse, message: string, extra: Record<string, unknown> = {}) =>
  res.status(409).json({ type: "not_allowed", code: "delivery_changed", message, ...extra })

/**
 * POST /store/payment-collections/:id/payment-sessions: justo antes de cobrar se
 * recotiza el envio con el stock, la ocupacion y la tarifa de este momento. Si
 * el precio cambio o ya no se puede entregar, se avisa y no se inicia el pago.
 */
export async function requoteBeforePayment(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [collection],
  } = await query.graph({ entity: "payment_collection", fields: ["id", "cart.id"], filters: { id: req.params.id } })
  const cartId = (collection as { cart?: { id?: string } | null } | undefined)?.cart?.id
  if (!cartId) return next()

  const state = await quoteState(req, cartId)
  if (!state?.quote) {
    return res.status(400).json({ type: "invalid_data", message: NO_QUOTE_MESSAGE })
  }

  const { result } = await setCartDeliveryWorkflow(req.scope).run({ input: { cart_id: cartId } })
  if (!result.ok) {
    return conflict(res, result.message, { next_available: result.next_available })
  }
  if (result.quote.total !== state.quote.amount) {
    return conflict(res, `El costo del envío cambió a ${money(result.quote.total)}. Revisalo antes de pagar.`)
  }
  next()
}

/**
 * POST /store/carts/:id/complete: el envio tiene que estar cotizado (firmado)
 * para la direccion, el dia y la franja que tiene el carrito ahora.
 */
export async function verifyDeliveryOnComplete(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const state = await quoteState(req, req.params.id)
  if (!state) return next()
  if (!state.quote) {
    return res.status(400).json({ type: "invalid_data", message: NO_QUOTE_MESSAGE })
  }
  if (!state.matches) {
    return conflict(res, CHANGED_MESSAGE)
  }
  next()
}
