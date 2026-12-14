import { eq } from "drizzle-orm"

import type { DbOrTx } from "../db"
import * as s from "../db/schema"
import { localNow } from "../domain/delivery-engine"
import { AppError } from "../errors"
import { deliveryChoiceProblem, readDeliveryChoice } from "../lib/delivery-choice"
import { validEmail, normalizeEmail } from "../auth/accounts"
import { type CartDeliveryPlan, planCartDelivery } from "./delivery-plan"

const clip = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "")

async function openCartRow(db: DbOrTx, cartId: string) {
  const [cart] = await db.select().from(s.cart).where(eq(s.cart.id, cartId))
  if (!cart || cart.completedAt) {
    throw new AppError(AppError.Types.NOT_FOUND, "Tu carrito ya no está disponible.")
  }
  return cart
}

/**
 * Guarda el email y la direccion de entrega (siempre en Argentina). Cambiar la
 * direccion borra el envio calculado: hay que volver a cotizarlo.
 */
export async function setCartAddress(db: DbOrTx, cartId: string, input: Record<string, unknown>) {
  const cart = await openCartRow(db, cartId)
  const email = normalizeEmail(clip(input.email, 200))
  const address: s.ShippingAddress = {
    first_name: clip(input.first_name, 80),
    last_name: clip(input.last_name, 80),
    address_1: clip(input.address_1, 200),
    address_2: clip(input.address_2, 120) || null,
    city: clip(input.city, 80),
    province: clip(input.province, 80) || null,
    postal_code: clip(input.postal_code, 12) || null,
    phone: clip(input.phone, 30) || null,
    country_code: "ar",
  }
  if (!address.first_name || !address.last_name) {
    throw new AppError(AppError.Types.INVALID_DATA, "Completá el nombre y el apellido de quien recibe.")
  }
  if (!address.address_1 || !address.city) {
    throw new AppError(AppError.Types.INVALID_DATA, "Completá la calle, la altura y la localidad.")
  }
  if (!validEmail(email)) {
    throw new AppError(AppError.Types.INVALID_DATA, "Revisá tu email.")
  }
  if (address.phone && !/^[0-9+()\-\s]{6,30}$/.test(address.phone)) {
    throw new AppError(AppError.Types.INVALID_DATA, "Revisá el teléfono.")
  }
  await db
    .update(s.cart)
    .set({ email, delivery: { ...cart.delivery, address, quote: null } })
    .where(eq(s.cart.id, cartId))
}

/**
 * Guarda el dia, la franja y las instrucciones (validados). El envio anterior
 * queda solo para no volver a buscar la direccion: la tienda lo recalcula enseguida
 * y el pago lo vuelve a cotizar.
 */
export async function setDeliveryChoice(db: DbOrTx, cartId: string, input: Record<string, unknown>, now = new Date()) {
  const cart = await openCartRow(db, cartId)
  const meta = {
    delivery_date: input.delivery_date ?? null,
    delivery_window: input.delivery_window ?? null,
    delivery_instructions: input.delivery_instructions ?? null,
  }
  const windows = await db.select().from(s.deliveryWindow).where(eq(s.deliveryWindow.isActive, true))
  const local = localNow(undefined, now)
  const problem = deliveryChoiceProblem(meta, {
    today: local.date,
    now: local.time,
    windows: windows.map((w) => ({ starts_at: w.startsAt, ends_at: w.endsAt })),
  })
  if (problem) {
    throw new AppError(AppError.Types.INVALID_DATA, problem)
  }
  const choice = readDeliveryChoice(meta)
  await db
    .update(s.cart)
    .set({
      delivery: { ...cart.delivery, date: choice.date, window: choice.window, instructions: choice.instructions },
    })
    .where(eq(s.cart.id, cartId))
}

/** Calcula el envio del carrito y, si se puede entregar, lo deja guardado (firmado). */
export async function quoteCart(db: DbOrTx, cartId: string, now = new Date()): Promise<CartDeliveryPlan> {
  const cart = await openCartRow(db, cartId)
  const lines = await db.select().from(s.cartItem).where(eq(s.cartItem.cartId, cartId))
  const d = cart.delivery
  const plan = await planCartDelivery(
    db,
    {
      id: cart.id,
      address: d.address ?? null,
      choice: readDeliveryChoice({
        delivery_date: d.date ?? null,
        delivery_window: d.window ?? null,
        delivery_instructions: d.instructions ?? null,
      }),
      previous_quote: d.quote,
      items: lines.map((l) => ({ variant_id: l.variantId, quantity: l.quantity })),
    },
    localNow(undefined, now)
  )
  await db
    .update(s.cart)
    .set({ delivery: { ...d, quote: plan.ok ? plan.token : null } })
    .where(eq(s.cart.id, cartId))
  return plan
}
