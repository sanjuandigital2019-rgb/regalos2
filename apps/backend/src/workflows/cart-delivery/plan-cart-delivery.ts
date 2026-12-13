import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"

import { readDeliveryChoice } from "../../lib/delivery-choice"
import { QUOTE_TTL_MS, QuotePayload, readQuote, signQuote } from "../../lib/delivery-quote-token"
import { addressHash, getGeocoder } from "../../lib/geocode"
import { ENVIO_PROVIDER_ID } from "../../modules/envio"
import { localNow, PointRejection, Quote, toMinutes, WindowOption } from "../../modules/delivery/engine"
import { loadDeliveryContext } from "../quote-delivery/steps/load-delivery-context"
import { planWithContext } from "../quote-delivery/steps/plan-delivery"

export type CartDeliveryProblem =
  | "no_items"
  | "no_address"
  | "address_not_found"
  | "address_imprecise"
  | "out_of_range"
  | "unavailable"
  | "no_stock"
  | "no_option"

export type CartDeliveryPlan =
  | {
      ok: true
      shipping_option_id: string
      token: string
      quote: Quote
      location_id: string
      date: string
      window: WindowOption
      asap: boolean
      formatted_address: string | null
    }
  | {
      ok: false
      code: CartDeliveryProblem
      message: string
      /** Si el dia o la franja no se pueden, lo primero que si */
      next_available: { date: string; window: WindowOption; total: number } | null
    }

/** Cuantos dias para adelante se busca la proxima entrega posible. */
export const SEARCH_DAYS = 7

const WEEKDAY_FORMAT = new Intl.DateTimeFormat("es-AR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
})

export function dayLabel(date: string): string {
  return WEEKDAY_FORMAT.format(new Date(`${date}T12:00:00Z`))
}

const fail = (
  code: CartDeliveryProblem,
  message: string,
  next: { date: string; window: WindowOption; total: number } | null = null
): CartDeliveryPlan => ({ ok: false, code, message, next_available: next })

/** Mensaje para el cliente segun por que ningun punto pudo. */
export function rejectionMessage(rejections: PointRejection[]): { code: CartDeliveryProblem; message: string } {
  const active = rejections.filter((r) => !r.reasons.includes("inactive"))
  if (active.length && active.every((r) => r.reasons.includes("out_of_range"))) {
    return { code: "out_of_range", message: "Todavía no llegamos a esa dirección. Por ahora entregamos en CABA." }
  }
  const inRange = active.filter((r) => !r.reasons.includes("out_of_range"))
  if (inRange.length && inRange.every((r) => r.reasons.includes("missing_stock"))) {
    return {
      code: "no_stock",
      message: "Ningún local cercano tiene todo tu pedido junto. Quitá algún producto o bajá una cantidad.",
    }
  }
  return { code: "unavailable", message: "No hay entregas posibles para ese día y franja." }
}

/**
 * Primer dia y franja a intentar cuando el cliente no eligio: la primera franja
 * de hoy que todavia no termino, o la primera de manana.
 */
export function firstSlot(
  windows: WindowOption[],
  now: { date: string; time: string },
  tomorrow: string
): { date: string; window: WindowOption } | null {
  const ordered = [...windows].sort((a, b) => toMinutes(a.starts_at) - toMinutes(b.starts_at))
  if (!ordered.length) return null
  const today = ordered.find((w) => toMinutes(w.ends_at) > toMinutes(now.time))
  return today ? { date: now.date, window: today } : { date: tomorrow, window: ordered[0] }
}

type CartForDelivery = {
  id: string
  currency_code: string
  metadata: Record<string, unknown> | null
  shipping_address: {
    address_1?: string | null
    address_2?: string | null
    city?: string | null
    province?: string | null
    postal_code?: string | null
    country_code?: string | null
  } | null
  items: { variant_id: string | null; quantity: number; requires_shipping?: boolean | null }[]
  shipping_methods: { shipping_option_id: string | null; data: Record<string, unknown> | null }[]
}

const nextDay = (date: string) => {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

/**
 * Calcula el envio de un carrito con el motor: ubica la direccion (Google Maps,
 * una vez por direccion), elige el punto que tiene todo y cotiza el dia y la
 * franja elegidos (o los primeros posibles). No modifica nada.
 */
export async function planCartDelivery(container: MedusaContainer, cartId: string): Promise<CartDeliveryPlan> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [found],
  } = await query.graph({
    entity: "cart",
    fields: [
      "id",
      "currency_code",
      "metadata",
      "shipping_address.*",
      "items.variant_id",
      "items.quantity",
      "items.requires_shipping",
      "shipping_methods.shipping_option_id",
      "shipping_methods.data",
    ],
    filters: { id: cartId },
  })
  if (!found) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "No encontramos el carrito.")
  }
  const cart = found as unknown as CartForDelivery

  const items = cart.items
    .filter((i) => i.variant_id && i.requires_shipping !== false)
    .map((i) => ({ variant_id: i.variant_id!, quantity: Number(i.quantity) }))
  if (!items.length) {
    return fail("no_items", "Tu carrito está vacío.")
  }

  const address = cart.shipping_address
  if (!address?.address_1?.trim() || !address.city?.trim()) {
    return fail("no_address", "Cargá la dirección de entrega para calcular el envío.")
  }

  // La direccion ya cotizada no se vuelve a buscar en Google
  const hash = addressHash(address)
  const previous = cart.shipping_methods
    .map((m) => readQuote(m.data?.quote, null))
    .find((q): q is QuotePayload => !!q && q.cart_id === cart.id && q.address_hash === hash)
  let destination = previous ? { latitude: previous.latitude, longitude: previous.longitude } : null
  let formatted: string | null = null
  if (!destination) {
    const geo = await getGeocoder()(address)
    if (!geo) {
      return fail("address_not_found", "No encontramos esa dirección. Revisá la calle, la altura y la localidad.")
    }
    if (!geo.precise) {
      return fail("address_imprecise", "Encontramos la calle pero no la altura exacta. Revisá el número.")
    }
    destination = { latitude: geo.latitude, longitude: geo.longitude }
    formatted = geo.formatted_address
  }

  const now = localNow()
  const choice = readDeliveryChoice(cart.metadata)
  const asap = !choice.date && !choice.window
  const startDate = choice.date ?? now.date

  const context = await loadDeliveryContext(container, { items, date: startDate, days_ahead: SEARCH_DAYS })
  const windows = context.windows
  const slot = choice.window
    ? { date: startDate, window: choice.window }
    : choice.date
      ? { date: startDate, window: [...windows].sort((a, b) => toMinutes(a.starts_at) - toMinutes(b.starts_at))[0] }
      : firstSlot(windows, now, nextDay(now.date))
  if (!slot?.window) {
    return fail("unavailable", "Por ahora no hay franjas de entrega configuradas.")
  }

  const result = planWithContext({
    context,
    destination,
    date: slot.date,
    window: slot.window,
    now,
    allow_split: false,
    days_ahead: SEARCH_DAYS,
  })

  // Lo pedido, o lo primero posible si el cliente no ato el dia y la franja
  let chosen: { date: string; window: WindowOption; plan: typeof result } | null = null
  if (result.allocation.ok) {
    chosen = { date: slot.date, window: slot.window, plan: result }
  } else if (result.next_available && (asap || (!choice.window && result.next_available.date === slot.date))) {
    const next = result.next_available
    chosen = { date: next.date, window: next.window, plan: { ...next, next_available: null } }
  }

  if (!chosen || !chosen.plan.allocation.ok || !chosen.plan.quote) {
    const why = result.allocation.ok
      ? { code: "unavailable" as const, message: "" }
      : rejectionMessage(result.allocation.rejections)
    const next = result.next_available
    if (why.code === "unavailable" && next?.quote) {
      return fail(
        "unavailable",
        `Para ese día y franja no podemos entregarlo. Lo más pronto posible es el ${dayLabel(next.date)} de ${next.window.starts_at} a ${next.window.ends_at} h.`,
        { date: next.date, window: next.window, total: next.quote.total }
      )
    }
    return fail(why.code, why.message || "No hay entregas posibles para ese día y franja.")
  }

  const [assignment] = chosen.plan.allocation.assignments
  const optionId = await shippingOptionFor(container, assignment.point_id)
  if (!optionId) {
    return fail("no_option", "No pudimos preparar el envío desde el local elegido. Probá de nuevo en un rato.")
  }

  const quote = chosen.plan.quote
  const token = signQuote({
    cart_id: cart.id,
    location_id: assignment.point_id,
    amount: quote.total,
    expires_at: Date.now() + QUOTE_TTL_MS,
    address_hash: hash,
    latitude: destination.latitude,
    longitude: destination.longitude,
    date: chosen.date,
    window: chosen.window,
    asap,
  })

  return {
    ok: true,
    shipping_option_id: optionId,
    token,
    quote,
    location_id: assignment.point_id,
    date: chosen.date,
    window: chosen.window,
    asap,
    formatted_address: formatted,
  }
}

/** Opcion de envio propia del punto (una por punto, creada al darlo de alta). */
async function shippingOptionFor(container: MedusaContainer, locationId: string): Promise<string | null> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "shipping_option",
    fields: ["id", "provider_id", "service_zone.fulfillment_set.locations.id"],
    filters: { provider_id: ENVIO_PROVIDER_ID },
  })
  const option = data.find((o) => {
    const set = o.service_zone?.fulfillment_set as unknown as { locations?: { id: string }[] } | undefined
    return set?.locations?.some((l) => l.id === locationId)
  })
  return option?.id ?? null
}
