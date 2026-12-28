import { and, asc, eq, inArray } from "drizzle-orm"

import type { DbOrTx } from "../db"
import * as s from "../db/schema"
import {
  addDays,
  type DeliveryPlan,
  findNextWindow,
  localNow,
  planDelivery,
  type PointCandidate,
  type PointRejection,
  type Quote,
  type RateConfig,
  type RequestedItem,
  toMinutes,
  type WindowOption,
} from "../domain/delivery-engine"
import { AppError } from "../errors"
import { type DeliveryChoice } from "../lib/delivery-choice"
import { QUOTE_TTL_MS, type QuotePayload, readQuote, signQuote } from "../lib/delivery-quote-token"
import { addressHash, getGeocoder } from "../lib/geocode"

/** Entregas que ocupan lugar en la franja de un punto. */
const ACTIVE_STATUSES = [
  "scheduled",
  "received",
  "preparing",
  "ready_for_pickup",
  "shipped",
  "delivered",
  "problem",
] as const

export type PointBase = Omit<PointCandidate, "orders_in_window">

export type DeliveryContext = {
  items: RequestedItem[]
  points: PointBase[]
  rate: RateConfig
  windows: WindowOption[]
  /** Entregas y pedidos sin pagar por "punto|fecha|inicio de franja" */
  occupancy: Record<string, number>
}

export const occupancyKey = (pointId: string, date: string, startsAt: string) => `${pointId}|${date}|${startsAt}`

/**
 * Todo lo que el motor logistico necesita: lo pedido (solo lo que controla
 * stock), los puntos con horarios y disponible, la ocupacion de las franjas,
 * la tarifa activa y los feriados.
 */
export async function loadDeliveryContext(
  db: DbOrTx,
  input: { items: { variant_id: string; quantity: number }[]; date: string; days_ahead: number }
): Promise<DeliveryContext> {
  const variantIds = Array.from(new Set(input.items.map((i) => i.variant_id)))
  const variants = variantIds.length
    ? await db
        .select({ id: s.productVariant.id, manage: s.productVariant.manageInventory })
        .from(s.productVariant)
        .where(inArray(s.productVariant.id, variantIds))
    : []
  const managed = new Set(variants.filter((v) => v.manage).map((v) => v.id))
  const totals = new Map<string, number>()
  for (const line of input.items) {
    if (managed.has(line.variant_id)) totals.set(line.variant_id, (totals.get(line.variant_id) ?? 0) + line.quantity)
  }
  const items: RequestedItem[] = Array.from(totals, ([id, quantity]) => ({ id, quantity }))

  const [points, hours, levels] = await Promise.all([
    db.select().from(s.partnerPoint),
    db.select().from(s.partnerPointOpeningHour),
    items.length
      ? db
          .select()
          .from(s.stockLevel)
          .where(
            inArray(
              s.stockLevel.variantId,
              items.map((i) => i.id)
            )
          )
      : Promise.resolve([]),
  ])

  const dates = Array.from({ length: input.days_ahead + 1 }, (_, i) => addDays(input.date, i))
  const deliveries = await db
    .select({ pointId: s.delivery.pointId, date: s.delivery.scheduledDate, startsAt: s.delivery.windowStartsAt })
    .from(s.delivery)
    .where(and(inArray(s.delivery.scheduledDate, dates), inArray(s.delivery.status, [...ACTIVE_STATUSES])))
  // Los pedidos esperando el pago tambien ocupan su franja
  const pending = await db
    .select({ pointId: s.order.pointId, delivery: s.order.delivery })
    .from(s.order)
    .where(eq(s.order.status, "pending_payment"))
  const occupancy: Record<string, number> = {}
  const count = (pointId: string, date: string, startsAt: string) => {
    const key = occupancyKey(pointId, date, startsAt)
    occupancy[key] = (occupancy[key] ?? 0) + 1
  }
  for (const d of deliveries) count(d.pointId, d.date, d.startsAt)
  for (const o of pending) {
    const date = o.delivery?.date as string | undefined
    const window = o.delivery?.window as { starts_at?: string } | undefined
    if (date && window?.starts_at && dates.includes(date)) count(o.pointId, date, window.starts_at)
  }

  const [rate] = await db.select().from(s.deliveryRate).where(eq(s.deliveryRate.isActive, true)).limit(1)
  if (!rate) {
    throw new AppError(AppError.Types.UNEXPECTED_STATE, "Todavía no hay una tarifa de envío activa.")
  }
  const [surcharges, holidays, windows] = await Promise.all([
    db.select().from(s.deliveryRateSurcharge).where(eq(s.deliveryRateSurcharge.rateId, rate.id)),
    db.select({ date: s.deliveryHoliday.date }).from(s.deliveryHoliday),
    db
      .select()
      .from(s.deliveryWindow)
      .where(eq(s.deliveryWindow.isActive, true))
      .orderBy(asc(s.deliveryWindow.sortOrder)),
  ])

  return {
    items,
    points: points.map((p) => ({
      id: p.id,
      name: p.name,
      latitude: p.latitude,
      longitude: p.longitude,
      is_active: p.isActive,
      prep_time_minutes: p.prepTimeMinutes,
      prep_capacity_per_window: p.prepCapacityPerWindow,
      opening_hours: hours
        .filter((h) => h.pointId === p.id)
        .map((h) => ({ weekday: h.weekday, opens_at: h.opensAt, closes_at: h.closesAt })),
      stock: Object.fromEntries(
        levels.filter((l) => l.pointId === p.id).map((l) => [l.variantId, Math.max(0, l.quantity - l.reserved)])
      ),
    })),
    occupancy,
    windows: windows.map((w) => ({ starts_at: w.startsAt, ends_at: w.endsAt })),
    rate: {
      currency_code: "ars",
      base_amount: rate.baseAmount,
      per_km_amount: rate.perKmAmount,
      split_surcharge_amount: rate.splitSurchargeAmount,
      max_distance_km: rate.maxDistanceKm,
      road_factor: rate.roadFactor,
      average_speed_kmh: rate.averageSpeedKmh,
      demand_threshold: rate.demandThreshold,
      demand_factor: rate.demandFactor,
      round_to: rate.roundTo,
      surcharges: surcharges.map((x) => ({
        label: x.label,
        weekday: x.weekday,
        holidays_only: x.holidaysOnly,
        starts_at: x.startsAt,
        ends_at: x.endsAt,
        factor: x.factor,
      })),
      holidays: holidays.map((h) => h.date),
    },
  }
}

export type QuoteDeliveryResult = DeliveryPlan & {
  next_available: ({ date: string; window: WindowOption } & DeliveryPlan) | null
}

/** Planifica con el contexto cargado; si la franja no se puede, busca la proxima. */
export function planWithContext(input: {
  context: DeliveryContext
  destination: { latitude: number; longitude: number }
  date: string
  window: WindowOption
  now?: { date: string; time: string }
  allow_split: boolean
  days_ahead: number
}): QuoteDeliveryResult {
  const { context } = input
  const pointsFor = (date: string, window: WindowOption): PointCandidate[] =>
    context.points.map((p) => ({
      ...p,
      orders_in_window: context.occupancy[occupancyKey(p.id, date, window.starts_at)] ?? 0,
    }))
  const request = {
    items: context.items,
    destination: input.destination,
    date: input.date,
    window: input.window,
    now: input.now,
  }
  const options = { allowSplit: input.allow_split, daysAhead: input.days_ahead }
  const plan = planDelivery(pointsFor(input.date, input.window), request, context.rate, options)
  return {
    ...plan,
    next_available: plan.allocation.ok
      ? null
      : findNextWindow(pointsFor, request, context.rate, context.windows, options),
  }
}

export type CartDeliveryProblem =
  | "no_items"
  | "no_address"
  | "address_not_found"
  | "address_imprecise"
  | "out_of_range"
  | "unavailable"
  | "no_stock"

export type CartDeliveryPlan =
  | {
      ok: true
      token: string
      quote: Quote
      point_id: string
      date: string
      window: WindowOption
      asap: boolean
      formatted_address: string | null
    }
  | {
      ok: false
      code: CartDeliveryProblem
      message: string
      next_available: { date: string; window: WindowOption; total: number } | null
    }

export const SEARCH_DAYS = 7

const WEEKDAY_FORMAT = new Intl.DateTimeFormat("es-AR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
})
export const dayLabel = (date: string) => WEEKDAY_FORMAT.format(new Date(`${date}T12:00:00Z`))

const fail = (
  code: CartDeliveryProblem,
  message: string,
  next: { date: string; window: WindowOption; total: number } | null = null
): CartDeliveryPlan => ({
  ok: false,
  code,
  message,
  next_available: next,
})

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

/** Primer dia y franja cuando el cliente no eligio: la primera de hoy que no termino, o la primera de manana. */
export function firstSlot(windows: WindowOption[], now: { date: string; time: string }, tomorrow: string) {
  const ordered = [...windows].sort((a, b) => toMinutes(a.starts_at) - toMinutes(b.starts_at))
  if (!ordered.length) return null
  const today = ordered.find((w) => toMinutes(w.ends_at) > toMinutes(now.time))
  return today ? { date: now.date, window: today } : { date: tomorrow, window: ordered[0] }
}

export type CartForDelivery = {
  id: string
  address: {
    address_1?: string | null
    address_2?: string | null
    city?: string | null
    province?: string | null
    postal_code?: string | null
    country_code?: string | null
  } | null
  choice: DeliveryChoice
  previous_quote: string | null | undefined
  items: { variant_id: string; quantity: number }[]
}

/**
 * Calcula el envio de un carrito con el motor: ubica la direccion (Google
 * Maps, una vez por direccion), elige el punto que tiene todo y cotiza el dia
 * y la franja elegidos (o los primeros posibles). No modifica nada.
 */
export async function planCartDelivery(db: DbOrTx, cart: CartForDelivery, now = localNow()): Promise<CartDeliveryPlan> {
  if (!cart.items.length) {
    return fail("no_items", "Tu carrito está vacío.")
  }
  const address = cart.address
  if (!address?.address_1?.trim() || !address.city?.trim()) {
    return fail("no_address", "Cargá la dirección de entrega para calcular el envío.")
  }
  const hash = addressHash(address)
  const previous = readQuote(cart.previous_quote, null)
  let destination =
    previous && previous.cart_id === cart.id && previous.address_hash === hash
      ? { latitude: previous.latitude, longitude: previous.longitude }
      : null
  let formatted: string | null = null
  if (!destination) {
    const geo = await getGeocoder()(address)
    if (!geo) {
      return fail("address_not_found", "No encontramos esa dirección. Revisá la calle, la altura y la localidad.")
    }
    if (!geo.precise) {
      return fail("address_imprecise", "No pudimos ubicar la altura exacta. Escribí el nombre completo de la calle, el número y la localidad.")
    }
    destination = { latitude: geo.latitude, longitude: geo.longitude }
    formatted = geo.formatted_address
  }

  const choice = cart.choice
  const asap = !choice.date && !choice.window
  const startDate = choice.date ?? now.date
  const context = await loadDeliveryContext(db, { items: cart.items, date: startDate, days_ahead: SEARCH_DAYS })
  const windows = context.windows
  const slot = choice.window
    ? { date: startDate, window: choice.window }
    : choice.date
    ? { date: startDate, window: [...windows].sort((a, b) => toMinutes(a.starts_at) - toMinutes(b.starts_at))[0] }
    : firstSlot(windows, now, addDays(now.date, 1))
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
  let chosen: { date: string; window: WindowOption; plan: QuoteDeliveryResult } | null = null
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
        `Para ese día y franja no podemos entregarlo. Lo más pronto posible es el ${dayLabel(next.date)} de ${
          next.window.starts_at
        } a ${next.window.ends_at} h.`,
        { date: next.date, window: next.window, total: next.quote.total }
      )
    }
    return fail(why.code, why.message || "No hay entregas posibles para ese día y franja.")
  }

  const [assignment] = chosen.plan.allocation.assignments
  const quote = chosen.plan.quote
  const payload: QuotePayload = {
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
  }
  return {
    ok: true,
    token: signQuote(payload),
    quote,
    point_id: assignment.point_id,
    date: chosen.date,
    window: chosen.window,
    asap,
    formatted_address: formatted,
  }
}
