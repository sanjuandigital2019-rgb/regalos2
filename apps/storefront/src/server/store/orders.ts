import { and, desc, eq, inArray } from "drizzle-orm"

import type { HttpTypes } from "../../lib/store-types"
import type { DbOrTx } from "../db"
import * as s from "../db/schema"
import { giftCodeSecret, orderIdFromGiftCode } from "../domain/gifting/gift-code"
import { buildGiftView, type GiftView } from "../domain/gifting/gift-view"

type OrderRow = typeof s.order.$inferSelect

const PAYMENT_STATUS: Record<OrderRow["status"], string> = {
  pending_payment: "awaiting",
  paid: "captured",
  canceled: "canceled",
  expired: "expired",
  refunded: "refunded",
}

async function itemsOf(db: DbOrTx, orderIds: string[]) {
  if (!orderIds.length) return []
  return db
    .select({ item: s.orderItem, handle: s.product.handle })
    .from(s.orderItem)
    .leftJoin(s.product, eq(s.product.id, s.orderItem.productId))
    .where(inArray(s.orderItem.orderId, orderIds))
}

function toStoreOrder(
  o: OrderRow,
  rows: Awaited<ReturnType<typeof itemsOf>>,
  payments: (typeof s.payment.$inferSelect)[],
  deliveryStatus: string | null
): HttpTypes.StoreOrder {
  const items: HttpTypes.StoreOrderLineItem[] = rows
    .filter((r) => r.item.orderId === o.id)
    .map(({ item, handle }) => ({
      id: item.id,
      title: item.variantTitle ?? item.productTitle,
      product_title: item.productTitle,
      product_handle: handle,
      product_id: item.productId,
      variant_id: item.variantId,
      variant_title: item.variantTitle,
      variant_sku: item.sku,
      thumbnail: item.thumbnail,
      quantity: item.quantity,
      unit_price: item.unitPrice,
      subtotal: item.unitPrice * item.quantity,
      total: item.unitPrice * item.quantity,
      original_total: item.unitPrice * item.quantity,
      metadata: item.metadata,
      created_at: o.createdAt.toISOString(),
      variant: undefined,
      product: item.productId
        ? { id: item.productId, handle: handle ?? "", title: item.productTitle, thumbnail: item.thumbnail }
        : null,
    }))
  const d = o.delivery as {
    date?: string
    window?: { starts_at: string; ends_at: string }
    instructions?: string | null
  }
  return {
    id: o.id,
    display_id: o.displayId,
    email: o.email,
    status: o.status,
    payment_status: PAYMENT_STATUS[o.status],
    fulfillment_status: deliveryStatus ?? (o.status === "paid" ? "received" : o.status),
    currency_code: "ars",
    created_at: o.createdAt.toISOString(),
    items,
    shipping_address: o.shippingAddress,
    billing_address: o.shippingAddress,
    shipping_methods: [{ id: "envio", name: "Envío RegalarIA", amount: o.shippingTotal, total: o.shippingTotal }],
    payment_collections: [
      {
        payments: payments
          .filter((p) => p.orderId === o.id)
          .map((p) => ({
            id: p.id,
            provider_id: p.providerPaymentId.startsWith("prueba-") ? "prueba" : "mercadopago",
            amount: p.amount,
            created_at: p.createdAt.toISOString(),
          })),
      },
    ],
    metadata: {
      delivery_date: d.date ?? null,
      delivery_window: d.window ?? null,
      delivery_instructions: d.instructions ?? null,
    },
    item_total: o.subtotal,
    item_subtotal: o.subtotal,
    subtotal: o.subtotal,
    total: o.total,
    shipping_total: o.shippingTotal,
    shipping_subtotal: o.shippingTotal,
    discount_total: 0,
    tax_total: 0,
    original_total: o.total,
    gift_card_total: 0,
    customer_id: o.customerId,
  }
}

async function buildOrders(db: DbOrTx, orders: OrderRow[]) {
  const ids = orders.map((o) => o.id)
  if (!ids.length) return []
  const [rows, payments, deliveries] = await Promise.all([
    itemsOf(db, ids),
    db.select().from(s.payment).where(inArray(s.payment.orderId, ids)),
    db
      .select({ orderId: s.delivery.orderId, status: s.delivery.status })
      .from(s.delivery)
      .where(inArray(s.delivery.orderId, ids)),
  ])
  return orders.map((o) => toStoreOrder(o, rows, payments, deliveries.find((d) => d.orderId === o.id)?.status ?? null))
}

/**
 * Un pedido, solo para quien puede verlo: su cliente, o quien tiene en la
 * cookie el carrito con el que se compro (compra sin cuenta).
 */
export async function orderForViewer(
  db: DbOrTx,
  orderId: string,
  viewer: { customerId: string | null; cartId: string | null }
): Promise<HttpTypes.StoreOrder | null> {
  const [o] = await db.select().from(s.order).where(eq(s.order.id, orderId))
  if (!o) return null
  const mine =
    (viewer.customerId && o.customerId === viewer.customerId) || (viewer.cartId && o.cartId === viewer.cartId)
  if (!mine) return null
  const [view] = await buildOrders(db, [o])
  return view
}

/** Pedidos pagados (o devueltos) de un cliente, del mas nuevo al mas viejo. */
export async function ordersForCustomer(db: DbOrTx, customerId: string, limit = 20, offset = 0) {
  const orders = await db
    .select()
    .from(s.order)
    .where(and(eq(s.order.customerId, customerId), inArray(s.order.status, ["paid", "refunded"])))
    .orderBy(desc(s.order.createdAt))
    .limit(Math.min(limit, 50))
    .offset(offset)
  return buildOrders(db, orders)
}

/** Lo que ve quien recibe el regalo al escanear el QR (sin precios ni datos del comprador). */
export async function giftForCode(db: DbOrTx, code: string): Promise<GiftView | null> {
  const orderId = orderIdFromGiftCode(code, giftCodeSecret())
  if (!orderId) return null
  const [o] = await db.select({ id: s.order.id, status: s.order.status }).from(s.order).where(eq(s.order.id, orderId))
  if (!o || (o.status !== "paid" && o.status !== "refunded")) return null
  const rows = await itemsOf(db, [o.id])
  return buildGiftView({
    id: o.id,
    items: rows.map(({ item, handle }) => ({
      title: item.variantTitle ?? item.productTitle,
      product_title: item.productTitle,
      product_handle: handle,
      thumbnail: item.thumbnail,
      quantity: item.quantity,
      metadata: item.metadata,
    })),
  })
}
