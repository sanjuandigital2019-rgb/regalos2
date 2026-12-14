import { and, asc, eq, isNull, sql } from "drizzle-orm"

import { ARGENTINA, type HttpTypes } from "../../lib/store-types"
import type { DbOrTx } from "../db"
import * as s from "../db/schema"
import { cartItemsForBox } from "../domain/gifting/engine/box"
import { AppError } from "../errors"
import { newId } from "../ids"
import { readQuote } from "../lib/delivery-quote-token"
import { isBelowSingleMinimum, minSingleItemPrice, singleMinimumMessage } from "../lib/sale-rules"
import { quoteBox, type BoxRequest } from "./gift-box"
import { loadVariants, type PricedVariant } from "./variants"

export const MAX_LINE_QUANTITY = 20
export const MAX_CART_LINES = 60

const region = ARGENTINA

export async function createCart(db: DbOrTx, customerId: string | null) {
  const [row] = await db
    .insert(s.cart)
    .values({ id: newId("cart"), customerId })
    .returning()
  return row
}

/** Carrito abierto (no convertido en pedido). */
export async function openCart(db: DbOrTx, cartId: string | undefined | null) {
  if (!cartId) return null
  const [row] = await db
    .select()
    .from(s.cart)
    .where(and(eq(s.cart.id, cartId), isNull(s.cart.completedAt)))
  return row ?? null
}

type LineRow = typeof s.cartItem.$inferSelect

/** Cuanto de cada variante hay en el carrito (sumando cajas y sueltos). */
const quantitiesByVariant = (lines: Pick<LineRow, "variantId" | "quantity">[]) => {
  const totals = new Map<string, number>()
  for (const l of lines) totals.set(l.variantId, (totals.get(l.variantId) ?? 0) + l.quantity)
  return totals
}

function checkStock(variants: Map<string, PricedVariant>, wanted: Map<string, number>) {
  for (const [variantId, qty] of Array.from(wanted)) {
    const v = variants.get(variantId)
    if (v && qty > v.available) {
      throw new AppError(
        AppError.Types.NOT_ALLOWED,
        v.available > 0 ? `De "${v.title}" quedan ${v.available}.` : `"${v.title}" no tiene stock ahora.`
      )
    }
  }
}

async function lines(db: DbOrTx, cartId: string) {
  return db.select().from(s.cartItem).where(eq(s.cartItem.cartId, cartId)).orderBy(asc(s.cartItem.createdAt))
}

/** Agrega un producto suelto. Las cajas, tarjetas y productos baratos van por el armador. */
export async function addLine(db: DbOrTx, cartId: string, variantId: string, quantity: number) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_LINE_QUANTITY) {
    throw new AppError(AppError.Types.INVALID_DATA, "Revisá la cantidad.")
  }
  const current = await lines(db, cartId)
  if (current.length >= MAX_CART_LINES) {
    throw new AppError(AppError.Types.NOT_ALLOWED, "El carrito está lleno.")
  }
  const variants = await loadVariants(db, [variantId, ...current.map((l) => l.variantId)])
  const v = variants.get(variantId)
  if (!v || !v.published) {
    throw new AppError(AppError.Types.NOT_FOUND, "Ese producto ya no está disponible.")
  }
  if (v.gift_kind !== "product") {
    throw new AppError(AppError.Types.NOT_ALLOWED, `"${v.title}" se suma dentro de una caja de regalo.`)
  }
  const min = minSingleItemPrice()
  if (isBelowSingleMinimum({ price: v.price, kind: v.gift_kind, min })) {
    throw new AppError(AppError.Types.NOT_ALLOWED, singleMinimumMessage(min))
  }
  const loose = current.find((l) => l.variantId === variantId && !l.metadata?.gift_box_id)
  const wanted = quantitiesByVariant(current)
  wanted.set(variantId, (wanted.get(variantId) ?? 0) + quantity)
  checkStock(variants, wanted)
  if (loose) {
    if (loose.quantity + quantity > MAX_LINE_QUANTITY) {
      throw new AppError(AppError.Types.INVALID_DATA, "Revisá la cantidad.")
    }
    await db
      .update(s.cartItem)
      .set({ quantity: loose.quantity + quantity })
      .where(eq(s.cartItem.id, loose.id))
  } else {
    await db.insert(s.cartItem).values({ id: newId("item"), cartId, variantId, quantity })
  }
  await touch(db, cartId)
}

/** Cambia la cantidad de un producto suelto. Lo de una caja se cambia rearmando la caja. */
export async function updateLine(db: DbOrTx, cartId: string, lineId: string, quantity: number) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_LINE_QUANTITY) {
    throw new AppError(AppError.Types.INVALID_DATA, "Revisá la cantidad.")
  }
  const current = await lines(db, cartId)
  const line = current.find((l) => l.id === lineId)
  if (!line) {
    throw new AppError(AppError.Types.NOT_FOUND, "Ese producto ya no está en tu carrito.")
  }
  if (line.metadata?.gift_box_id) {
    throw new AppError(AppError.Types.NOT_ALLOWED, "Para cambiar lo que tiene una caja, sacala y armala de nuevo.")
  }
  const wanted = quantitiesByVariant(current.map((l) => (l.id === lineId ? { ...l, quantity } : l)))
  checkStock(await loadVariants(db, Array.from(wanted.keys())), wanted)
  await db.update(s.cartItem).set({ quantity }).where(eq(s.cartItem.id, lineId))
  await touch(db, cartId)
}

/** Saca un producto suelto, o la caja entera si la linea es parte de una caja. */
export async function deleteLine(db: DbOrTx, cartId: string, lineId: string) {
  const [line] = await db
    .select()
    .from(s.cartItem)
    .where(and(eq(s.cartItem.id, lineId), eq(s.cartItem.cartId, cartId)))
  if (!line) return
  if (line.metadata?.gift_box_id) {
    await removeBox(db, cartId, line.metadata.gift_box_id)
  } else {
    await db.delete(s.cartItem).where(eq(s.cartItem.id, lineId))
  }
  await touch(db, cartId)
}

export async function removeBox(db: DbOrTx, cartId: string, boxId: string) {
  await db
    .delete(s.cartItem)
    .where(and(eq(s.cartItem.cartId, cartId), sql`${s.cartItem.metadata}->>'gift_box_id' = ${boxId}`))
  await touch(db, cartId)
}

/** Agrega una caja armada: el servidor vuelve a validar precios, stock y largo del mensaje. */
export async function addBox(db: DbOrTx, cartId: string, input: BoxRequest & { finish?: string | null }) {
  const quote = await quoteBox(db, input)
  if (!quote.valid) {
    throw new AppError(AppError.Types.INVALID_DATA, quote.issues.map((i) => i.message).join(" "))
  }
  const current = await lines(db, cartId)
  const groupId = newId("gbx")
  const finish = input.finish && ["ciruela", "marfil"].includes(input.finish) ? input.finish : null
  const items = cartItemsForBox(quote.size.box_variant_id, quote.lines, {
    group_id: groupId,
    size_code: quote.size.code,
    message: input.message,
    finish,
  })
  if (current.length + items.length > MAX_CART_LINES) {
    throw new AppError(AppError.Types.NOT_ALLOWED, "El carrito está lleno.")
  }
  const wanted = quantitiesByVariant([
    ...current,
    ...items.map((i) => ({ variantId: i.variant_id, quantity: i.quantity })),
  ])
  checkStock(await loadVariants(db, Array.from(wanted.keys())), wanted)
  await db.insert(s.cartItem).values(
    items.map((i) => ({
      id: newId("item"),
      cartId,
      variantId: i.variant_id,
      quantity: i.quantity,
      metadata: i.metadata as s.LineMeta,
    }))
  )
  await touch(db, cartId)
  return { gift_box_id: groupId }
}

async function touch(db: DbOrTx, cartId: string) {
  await db.update(s.cart).set({ updatedAt: new Date() }).where(eq(s.cart.id, cartId))
}

/** Une el carrito de un visitante con el de su cuenta al ingresar. */
export async function adoptCart(db: DbOrTx, cartId: string | undefined, customerId: string, email: string) {
  const c = await openCart(db, cartId)
  if (c && (!c.customerId || c.customerId === customerId)) {
    await db.update(s.cart).set({ customerId, email }).where(eq(s.cart.id, c.id))
  }
}

/**
 * El carrito como lo ve la tienda, con los precios de ahora. El envio sale de
 * la cotizacion firmada (si sigue vigente y es de este carrito).
 */
export async function cartView(db: DbOrTx, cartId: string): Promise<HttpTypes.StoreCart | null> {
  const c = await openCart(db, cartId)
  if (!c) return null
  const rows = await lines(db, cartId)
  const variants = await loadVariants(
    db,
    rows.map((l) => l.variantId)
  )
  const items: HttpTypes.StoreCartLineItem[] = rows.flatMap((l) => {
    const v = variants.get(l.variantId)
    if (!v) return []
    const total = v.price * l.quantity
    return [
      {
        id: l.id,
        title: v.variant_title,
        product_title: v.product_title,
        product_handle: v.product_handle,
        product_id: v.product_id,
        variant_id: v.id,
        variant_title: v.variant_title,
        variant_sku: v.sku,
        thumbnail: v.thumbnail,
        quantity: l.quantity,
        unit_price: v.price,
        subtotal: total,
        total,
        original_total:
          (v.compare_at_price && v.compare_at_price > v.price ? v.compare_at_price : v.price) * l.quantity,
        metadata: l.metadata,
        created_at: l.createdAt.toISOString(),
        variant: {
          id: v.id,
          title: v.variant_title,
          sku: v.sku,
          product_id: v.product_id,
          inventory_quantity: v.manage_inventory ? v.available : null,
          manage_inventory: v.manage_inventory,
          product: {
            id: v.product_id,
            handle: v.product_handle,
            title: v.product_title,
            thumbnail: v.thumbnail,
            metadata: { gift_kind: v.gift_kind },
          },
        },
        product: {
          id: v.product_id,
          handle: v.product_handle,
          title: v.product_title,
          thumbnail: v.thumbnail,
          metadata: { gift_kind: v.gift_kind },
        },
      },
    ]
  })
  const itemTotal = items.reduce((a, i) => a + (i.total ?? 0), 0)
  const quote = readQuote(c.delivery?.quote)
  const shipping = quote && quote.cart_id === c.id ? quote.amount : 0
  const address = c.delivery?.address

  return {
    id: c.id,
    email: c.email,
    customer_id: c.customerId,
    region_id: region.id,
    region,
    currency_code: "ars",
    items,
    shipping_address: address ?? null,
    billing_address: address ?? null,
    shipping_methods:
      quote && quote.cart_id === c.id
        ? [{ id: "envio", name: "Envío RegalarIA", amount: shipping, data: { quote: c.delivery?.quote } }]
        : [],
    promotions: [],
    metadata: {
      delivery_date: c.delivery?.date ?? null,
      delivery_window: c.delivery?.window ?? null,
      delivery_instructions: c.delivery?.instructions ?? null,
    },
    item_total: itemTotal,
    item_subtotal: itemTotal,
    subtotal: itemTotal,
    shipping_total: shipping,
    shipping_subtotal: shipping,
    discount_total: 0,
    tax_total: 0,
    gift_card_total: 0,
    original_total: itemTotal + shipping,
    total: itemTotal + shipping,
    created_at: c.createdAt.toISOString(),
  }
}
