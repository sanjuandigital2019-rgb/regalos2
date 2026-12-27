import { and, asc, desc, eq, gte, inArray, ne } from "drizzle-orm"
import { z } from "zod"

import type { DbOrTx } from "../db"
import * as s from "../db/schema"
import { AppError } from "../errors"
import { newId } from "../ids"
import { getGeocoder } from "../lib/geocode"
import { type SalesOrder, summarizeSales } from "../lib/sales-report"

/** Valida con zod y convierte el primer error en un mensaje para el panel. */
export function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input)
  if (!result.success) {
    const issue = result.error.issues[0]
    const field = issue.path.length ? `${issue.path.join(".")}: ` : ""
    throw new AppError(AppError.Types.INVALID_DATA, `${field}${issue.message}`)
  }
  return result.data
}

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$|^24:00$/, "Hora con formato HH:MM")
const text = (max: number) => z.string().trim().max(max)
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => v || null)

// ---------------------------------------------------------------- puntos aliados

const PointInput = z.object({
  name: text(80).min(1, "Escribí el nombre del punto"),
  address: text(200).min(1, "Escribí la dirección"),
  city: text(80).default("CABA"),
  latitude: z.number().min(-90).max(90).nullish(),
  longitude: z.number().min(-180).max(180).nullish(),
  prepCapacityPerWindow: z.number().int().min(0).max(1000),
  prepTimeMinutes: z
    .number()
    .int()
    .min(0)
    .max(24 * 60),
  contactName: optionalText(80),
  contactPhone: optionalText(40),
  notes: optionalText(500),
  isActive: z.boolean(),
  openingHours: z
    .array(
      z
        .object({ weekday: z.number().int().min(0).max(6), opensAt: hhmm, closesAt: hhmm })
        .refine((h) => h.opensAt < h.closesAt, "La hora de cierre tiene que ser posterior a la de apertura")
    )
    .max(28),
})
export type PointInput = z.input<typeof PointInput>

export async function listPoints(db: DbOrTx) {
  const [points, hours] = await Promise.all([
    db.select().from(s.partnerPoint).orderBy(asc(s.partnerPoint.name)),
    db
      .select()
      .from(s.partnerPointOpeningHour)
      .orderBy(asc(s.partnerPointOpeningHour.weekday), asc(s.partnerPointOpeningHour.opensAt)),
  ])
  return points.map((p) => ({ ...p, openingHours: hours.filter((h) => h.pointId === p.id) }))
}

/**
 * Crea o edita un punto. Sin coordenadas, las busca con Google Maps a partir
 * de la direccion (la ubicacion es la que usa el calculo de envio).
 */
export async function savePoint(db: DbOrTx, id: string | null, raw: unknown) {
  const input = parse(PointInput, raw)
  let { latitude, longitude } = input
  if (latitude == null || longitude == null) {
    const found = await getGeocoder()({
      address_1: input.address,
      city: input.city,
      province: "CABA",
      country_code: "ar",
    })
    if (!found)
      throw new AppError(
        AppError.Types.INVALID_DATA,
        "No encontramos esa dirección en el mapa. Revisala o cargá las coordenadas."
      )
    // De la ubicacion del punto sale el precio de todos sus envios: no puede ser aproximada
    if (!found.precise)
      throw new AppError(
        AppError.Types.INVALID_DATA,
        "Encontramos la calle pero no la altura exacta. Revisá el número o cargá las coordenadas."
      )
    latitude = found.latitude
    longitude = found.longitude
  }
  const values = {
    name: input.name,
    address: `${input.address}, ${input.city}`.replace(/, $/, ""),
    latitude,
    longitude,
    prepCapacityPerWindow: input.prepCapacityPerWindow,
    prepTimeMinutes: input.prepTimeMinutes,
    contactName: input.contactName,
    contactPhone: input.contactPhone,
    notes: input.notes,
    isActive: input.isActive,
  }
  return db.transaction(async (tx) => {
    const pointId = id ?? newId("ppt")
    if (id) {
      const done = await tx
        .update(s.partnerPoint)
        .set(values)
        .where(eq(s.partnerPoint.id, id))
        .returning({ id: s.partnerPoint.id })
      if (!done.length) throw new AppError(AppError.Types.NOT_FOUND, "No encontramos ese punto.")
      await tx.delete(s.partnerPointOpeningHour).where(eq(s.partnerPointOpeningHour.pointId, id))
    } else {
      await tx.insert(s.partnerPoint).values({ id: pointId, ...values })
    }
    if (input.openingHours.length) {
      await tx
        .insert(s.partnerPointOpeningHour)
        .values(input.openingHours.map((h) => ({ id: newId("poh"), pointId, ...h })))
    }
    return pointId
  })
}

/** Un punto con pedidos o stock no se borra: se desactiva. */
export async function deletePoint(db: DbOrTx, id: string): Promise<"deleted" | "deactivated"> {
  const [used] = await db.select({ id: s.order.id }).from(s.order).where(eq(s.order.pointId, id)).limit(1)
  const [stocked] = await db
    .select({ q: s.stockLevel.quantity })
    .from(s.stockLevel)
    .where(and(eq(s.stockLevel.pointId, id), ne(s.stockLevel.quantity, 0)))
    .limit(1)
  if (used || stocked) {
    await db.update(s.partnerPoint).set({ isActive: false }).where(eq(s.partnerPoint.id, id))
    return "deactivated"
  }
  await db.delete(s.partnerPoint).where(eq(s.partnerPoint.id, id))
  return "deleted"
}

// ---------------------------------------------------------------- envios

const money = z.number().int("Sin centavos").min(0).max(10_000_000)
const RateInput = z.object({
  name: text(80).min(1, "Escribí el nombre de la tarifa"),
  baseAmount: money,
  perKmAmount: money,
  splitSurchargeAmount: money,
  maxDistanceKm: z.number().positive().max(200),
  roadFactor: z.number().min(1).max(3),
  averageSpeedKmh: z.number().positive().max(120),
  demandThreshold: z.number().min(0).max(1),
  demandFactor: z.number().min(1).max(5),
  roundTo: z.number().int().min(1).max(10_000),
})
const SurchargeInput = z
  .object({
    label: text(80).min(1, "Escribí el nombre del recargo"),
    weekday: z.number().int().min(0).max(6).nullish(),
    holidaysOnly: z.boolean(),
    startsAt: hhmm.nullish().or(z.literal("").transform(() => null)),
    endsAt: hhmm.nullish().or(z.literal("").transform(() => null)),
    factor: z.number().min(1).max(5),
  })
  .refine(
    (v) => !v.startsAt === !v.endsAt && (!v.startsAt || v.startsAt < v.endsAt!),
    "Cargá desde y hasta, con el hasta después del desde"
  )
const WindowInput = z
  .object({
    label: text(80).min(1, "Escribí el nombre de la franja"),
    startsAt: hhmm,
    endsAt: hhmm,
    sortOrder: z.number().int().min(0).max(1000),
    isActive: z.boolean(),
  })
  .refine((w) => w.startsAt < w.endsAt, "La franja tiene que terminar después de empezar")
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha con formato AAAA-MM-DD")
  .refine((v) => new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v, "La fecha no existe")
const HolidayInput = z.object({ date: isoDate, label: text(80).min(1, "Escribí el motivo") })

export async function deliverySettings(db: DbOrTx) {
  const today = new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 10)
  const [rates, surcharges, windows, holidays] = await Promise.all([
    db.select().from(s.deliveryRate).orderBy(desc(s.deliveryRate.isActive), asc(s.deliveryRate.createdAt)),
    db.select().from(s.deliveryRateSurcharge),
    db.select().from(s.deliveryWindow).orderBy(asc(s.deliveryWindow.sortOrder), asc(s.deliveryWindow.startsAt)),
    db.select().from(s.deliveryHoliday).where(gte(s.deliveryHoliday.date, today)).orderBy(asc(s.deliveryHoliday.date)),
  ])
  return {
    rates: rates.map((r) => ({ ...r, surcharges: surcharges.filter((x) => x.rateId === r.id) })),
    windows,
    holidays,
  }
}

export async function saveRate(db: DbOrTx, id: string | null, raw: unknown) {
  const input = parse(RateInput, raw)
  if (id) await db.update(s.deliveryRate).set(input).where(eq(s.deliveryRate.id, id))
  else await db.insert(s.deliveryRate).values({ id: newId("drate"), ...input, isActive: false })
}

/** Deja una sola tarifa activa: la que se usa para cotizar. */
export async function activateRate(db: DbOrTx, id: string) {
  await db.transaction(async (tx) => {
    const [rate] = await tx.select({ id: s.deliveryRate.id }).from(s.deliveryRate).where(eq(s.deliveryRate.id, id))
    if (!rate) throw new AppError(AppError.Types.NOT_FOUND, "No encontramos esa tarifa.")
    await tx.update(s.deliveryRate).set({ isActive: false }).where(ne(s.deliveryRate.id, id))
    await tx.update(s.deliveryRate).set({ isActive: true }).where(eq(s.deliveryRate.id, id))
  })
}

export async function deleteRate(db: DbOrTx, id: string) {
  const [rate] = await db.select().from(s.deliveryRate).where(eq(s.deliveryRate.id, id))
  if (rate?.isActive)
    throw new AppError(AppError.Types.NOT_ALLOWED, "No se puede borrar la tarifa activa. Activá otra primero.")
  await db.delete(s.deliveryRate).where(eq(s.deliveryRate.id, id))
}

export async function saveSurcharge(db: DbOrTx, rateId: string, id: string | null, raw: unknown) {
  const input = parse(SurchargeInput, raw)
  const values = {
    ...input,
    weekday: input.weekday ?? null,
    startsAt: input.startsAt ?? null,
    endsAt: input.endsAt ?? null,
  }
  if (id)
    await db
      .update(s.deliveryRateSurcharge)
      .set(values)
      .where(and(eq(s.deliveryRateSurcharge.id, id), eq(s.deliveryRateSurcharge.rateId, rateId)))
  else await db.insert(s.deliveryRateSurcharge).values({ id: newId("dsur"), rateId, ...values })
}

export async function deleteSurcharge(db: DbOrTx, id: string) {
  await db.delete(s.deliveryRateSurcharge).where(eq(s.deliveryRateSurcharge.id, id))
}

export async function saveWindow(db: DbOrTx, id: string | null, raw: unknown) {
  const input = parse(WindowInput, raw)
  if (id) await db.update(s.deliveryWindow).set(input).where(eq(s.deliveryWindow.id, id))
  else await db.insert(s.deliveryWindow).values({ id: newId("dwin"), ...input })
}

export async function deleteWindow(db: DbOrTx, id: string) {
  await db.delete(s.deliveryWindow).where(eq(s.deliveryWindow.id, id))
}

export async function saveHoliday(db: DbOrTx, raw: unknown) {
  const input = parse(HolidayInput, raw)
  await db
    .insert(s.deliveryHoliday)
    .values({ id: newId("dhol"), ...input })
    .onConflictDoUpdate({ target: s.deliveryHoliday.date, set: { label: input.label } })
}

export async function deleteHoliday(db: DbOrTx, id: string) {
  await db.delete(s.deliveryHoliday).where(eq(s.deliveryHoliday.id, id))
}

// ---------------------------------------------------------------- cajas y combos

const BoxInput = z.object({
  code: text(20).regex(/^[A-Za-z0-9_-]+$/, "El código solo lleva letras, números, - y _"),
  name: text(80).min(1, "Escribí el nombre"),
  description: optionalText(300),
  maxItems: z.number().int().min(1).max(50),
  maxExtras: z.number().int().min(0).max(20),
  maxMessageLength: z.number().int().min(20).max(1000),
  sortOrder: z.number().int().min(0).max(1000),
  isActive: z.boolean(),
  variantId: z.string().min(1, "Elegí el producto que es la caja física"),
})

export async function listBoxes(db: DbOrTx) {
  return db.select().from(s.giftBoxSize).orderBy(asc(s.giftBoxSize.sortOrder))
}

export async function saveBox(db: DbOrTx, id: string | null, raw: unknown) {
  const input = parse(BoxInput, raw)
  const [dup] = await db
    .select({ id: s.giftBoxSize.id })
    .from(s.giftBoxSize)
    .where(id ? and(eq(s.giftBoxSize.code, input.code), ne(s.giftBoxSize.id, id)) : eq(s.giftBoxSize.code, input.code))
  if (dup) throw new AppError(AppError.Types.CONFLICT, "Ya hay una caja con ese código.")
  const [variant] = await db
    .select({ id: s.productVariant.id })
    .from(s.productVariant)
    .where(eq(s.productVariant.id, input.variantId))
  if (!variant) throw new AppError(AppError.Types.INVALID_DATA, "El producto de la caja no existe.")
  if (id) await db.update(s.giftBoxSize).set(input).where(eq(s.giftBoxSize.id, id))
  else await db.insert(s.giftBoxSize).values({ id: newId("gbox"), ...input })
}

export async function deleteBox(db: DbOrTx, id: string) {
  const [box] = await db.select().from(s.giftBoxSize).where(eq(s.giftBoxSize.id, id))
  if (!box) return
  const [combo] = await db
    .select({ name: s.giftCombo.name })
    .from(s.giftCombo)
    .where(eq(s.giftCombo.boxSizeCode, box.code))
    .limit(1)
  if (combo)
    throw new AppError(
      AppError.Types.NOT_ALLOWED,
      `El combo "${combo.name}" usa esta caja. Cambialo o desactivá la caja.`
    )
  await db.delete(s.giftBoxSize).where(eq(s.giftBoxSize.id, id))
}

const ComboInput = z.object({
  code: text(60).regex(/^[a-z0-9-]+$/, "El código va en minúsculas, números y guiones"),
  name: text(80).min(1, "Escribí el nombre"),
  audience: text(40).min(1, "Elegí para quién es"),
  description: optionalText(200),
  badge: optionalText(30),
  boxSizeCode: text(20).min(1, "Elegí la caja"),
  finish: z.enum(["ciruela", "marfil"]),
  items: z.array(text(120).min(1)).min(1, "Elegí al menos un producto").max(10),
  sortOrder: z.number().int().min(0).max(1000),
  isActive: z.boolean(),
})

export async function listCombos(db: DbOrTx) {
  return db.select().from(s.giftCombo).orderBy(asc(s.giftCombo.sortOrder))
}

export async function saveCombo(db: DbOrTx, id: string | null, raw: unknown) {
  const input = parse(ComboInput, raw)
  const [box] = await db
    .select({ maxItems: s.giftBoxSize.maxItems })
    .from(s.giftBoxSize)
    .where(eq(s.giftBoxSize.code, input.boxSizeCode))
  if (!box) throw new AppError(AppError.Types.INVALID_DATA, "Esa caja no existe.")
  if (input.items.length > box.maxItems)
    throw new AppError(AppError.Types.INVALID_DATA, `Esa caja lleva hasta ${box.maxItems} productos.`)
  const found = await db
    .select({ handle: s.product.handle })
    .from(s.product)
    .where(inArray(s.product.handle, input.items))
  const missing = input.items.filter((h) => !found.some((f) => f.handle === h))
  if (missing.length)
    throw new AppError(AppError.Types.INVALID_DATA, `No existen estos productos: ${missing.join(", ")}.`)
  const [dup] = await db
    .select({ id: s.giftCombo.id })
    .from(s.giftCombo)
    .where(id ? and(eq(s.giftCombo.code, input.code), ne(s.giftCombo.id, id)) : eq(s.giftCombo.code, input.code))
  if (dup) throw new AppError(AppError.Types.CONFLICT, "Ya hay un combo con ese código.")
  if (id) await db.update(s.giftCombo).set(input).where(eq(s.giftCombo.id, id))
  else await db.insert(s.giftCombo).values({ id: newId("gcombo"), ...input })
}

export async function deleteCombo(db: DbOrTx, id: string) {
  await db.delete(s.giftCombo).where(eq(s.giftCombo.id, id))
}

// ---------------------------------------------------------------- ventas

/** Ventas de los ultimos dias con los pedidos pagados (y devueltos, que restan). */
export async function salesReport(db: DbOrTx, days: number) {
  const since = new Date(Date.now() - days * 86_400_000)
  const orders = await db
    .select()
    .from(s.order)
    .where(and(gte(s.order.createdAt, since), inArray(s.order.status, ["paid", "refunded"])))
  const items = orders.length
    ? await db
        .select()
        .from(s.orderItem)
        .where(
          inArray(
            s.orderItem.orderId,
            orders.map((o) => o.id)
          )
        )
    : []
  const rows: SalesOrder[] = orders.map((o) => ({
    id: o.id,
    created_at: o.createdAt,
    canceled_at: o.status === "refunded" ? o.canceledAt ?? o.createdAt : null,
    status: o.status === "refunded" ? "canceled" : "completed",
    total: o.total - o.refundedTotal,
    items: items
      .filter((i) => i.orderId === o.id)
      .map((i) => ({
        product_title: i.productTitle,
        title: i.variantTitle,
        quantity: i.quantity,
        total: i.unitPrice * i.quantity,
      })),
  }))
  return summarizeSales(rows, days)
}
