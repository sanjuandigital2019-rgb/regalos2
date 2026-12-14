"use server"

import { asc, eq } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { currentCustomer } from "@server/auth/current"
import { quoteCart, setCartAddress, setDeliveryChoice } from "@server/checkout/cart-delivery"
import { startPayment } from "@server/checkout/payment"
import { db } from "@server/db"
import { deliveryWindow } from "@server/db/schema"
import { errorMessage } from "@server/http/errors"
import { accountRequiredToBuy } from "@server/lib/sale-rules"
import { getCartId } from "./cookies"

const refresh = () => revalidatePath("/", "layout")

/** Paso de la direccion (form action). Devuelve el mensaje de error o redirige a la entrega. */
export async function setAddresses(_state: unknown, formData: FormData): Promise<string | null> {
  const cartId = await getCartId()
  if (!cartId) return "Tu carrito venció. Volvé a agregar los productos."
  const field = (name: string) => String(formData.get(name) ?? "")
  try {
    await setCartAddress(db(), cartId, {
      email: field("email"),
      first_name: field("shipping_address.first_name"),
      last_name: field("shipping_address.last_name"),
      address_1: field("shipping_address.address_1"),
      address_2: field("shipping_address.address_2"),
      city: field("shipping_address.city"),
      province: field("shipping_address.province"),
      postal_code: field("shipping_address.postal_code"),
      phone: field("shipping_address.phone"),
    })
  } catch (e) {
    return errorMessage(e, "No pudimos guardar la dirección. Probá de nuevo.")
  }
  refresh()
  redirect("/ar/checkout?step=delivery")
}

/** Guarda dia, franja e instrucciones. Devuelve el error como dato. */
export async function saveDeliveryChoice(metadata: Record<string, unknown>): Promise<{ error: string | null }> {
  const cartId = await getCartId()
  if (!cartId) return { error: "Tu carrito venció. Volvé a agregar los productos." }
  try {
    await setDeliveryChoice(db(), cartId, metadata)
    refresh()
    return { error: null }
  } catch (e) {
    return { error: errorMessage(e, "No pudimos guardar la entrega. Probá de nuevo.") }
  }
}

export type DeliveryWindowChoice = { starts_at: string; ends_at: string }

export type DeliveryQuote = {
  amount: number
  currency_code: string
  distance_km: number
  date: string
  window: DeliveryWindowChoice
  asap: boolean
  slot_label: string | null
  formatted_address: string | null
}

export type DeliveryProblem = {
  code: string
  message: string
  next_available: { date: string; window: DeliveryWindowChoice; total: number } | null
}

const GENERIC = "No pudimos calcular el envío. Probá de nuevo en un rato."

/** Calcula el envio con la direccion, el dia y la franja guardados y lo deja puesto. */
export async function quoteCartDelivery(): Promise<{
  delivery: DeliveryQuote | null
  problem: DeliveryProblem | null
}> {
  const cartId = await getCartId()
  if (!cartId) {
    return { delivery: null, problem: { code: "no_cart", message: "No encontramos tu carrito.", next_available: null } }
  }
  try {
    const plan = await quoteCart(db(), cartId)
    refresh()
    if (!plan.ok) {
      return {
        delivery: null,
        problem: { code: plan.code, message: plan.message, next_available: plan.next_available },
      }
    }
    return {
      delivery: {
        amount: plan.quote.total,
        currency_code: "ars",
        distance_km: plan.quote.distance_km,
        date: plan.date,
        window: plan.window,
        asap: plan.asap,
        slot_label: plan.quote.slot_label,
        formatted_address: plan.formatted_address,
      },
      problem: null,
    }
  } catch (e) {
    return { delivery: null, problem: { code: "error", message: errorMessage(e, GENERIC), next_available: null } }
  }
}

/** Crea el pedido y devuelve a donde ir a pagar. */
export async function payCart(): Promise<{ redirect: string } | { error: string }> {
  const cartId = await getCartId()
  if (!cartId) return { error: "Tu carrito venció. Volvé a agregar los productos." }
  const customer = await currentCustomer()
  if (!customer && accountRequiredToBuy()) {
    return { error: "Ingresá a tu cuenta para comprar." }
  }
  try {
    const result = await startPayment(
      db(),
      cartId,
      customer
        ? {
            id: customer.id,
            email: customer.email,
            firstName: customer.firstName ?? "",
            lastName: customer.lastName ?? "",
          }
        : null
    )
    refresh()
    return { redirect: result.redirect }
  } catch (e) {
    return { error: errorMessage(e, "No pudimos iniciar el pago. Probá de nuevo.") }
  }
}

/** Franjas de entrega activas, para elegir en el checkout. */
export async function listDeliveryWindows(): Promise<
  { id: string; label: string; starts_at: string; ends_at: string }[]
> {
  const rows = await db()
    .select()
    .from(deliveryWindow)
    .where(eq(deliveryWindow.isActive, true))
    .orderBy(asc(deliveryWindow.sortOrder))
  return rows.map((w) => ({ id: w.id, label: w.label, starts_at: w.startsAt, ends_at: w.endsAt }))
}
