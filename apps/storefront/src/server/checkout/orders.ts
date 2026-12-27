import { and, eq, gt, inArray, isNotNull, lt, sql } from "drizzle-orm"

import type { DbOrTx, Tx } from "../db"
import * as s from "../db/schema"
import { localNow } from "../domain/delivery-engine"
import { renderOrderPlaced } from "../domain/email/templates"
import type { MpPayment } from "../domain/mercadopago/status"
import { sendEmailQuietly } from "../email/send"
import { AppError } from "../errors"
import { newId } from "../ids"
import { deliveryChoiceProblem, readDeliveryChoice } from "../lib/delivery-choice"
import { readQuote } from "../lib/delivery-quote-token"
import { addressHash } from "../lib/geocode"
import { loadVariants } from "../store/variants"
import { planCartDelivery } from "./delivery-plan"
import { baseUrl } from "./mercadopago"

/** Minutos para pagar: despues el pedido vence y el stock vuelve a estar disponible. */
export const PAYMENT_MINUTES = 30

export type CheckoutCustomer = { id: string; email: string; firstName: string; lastName: string } | null

const money = (n: number) => `$${n.toLocaleString("es-AR")}`

/**
 * Crea el pedido de un carrito, esperando el pago. Vuelve a validar todo con
 * los datos de ahora: precios, stock, la entrega elegida y el envio (si el
 * envio cambio, avisa sin crear nada). Reserva el stock en el punto que
 * despacha, asi nadie mas lo compra mientras se paga. Si el carrito ya tenia
 * un pedido sin pagar, lo reemplaza.
 */
export async function createOrderFromCart(db: DbOrTx, cartId: string, customer: CheckoutCustomer, now = new Date()) {
  // Libera antes el stock de pedidos vencidos: el cron puede correr una sola vez por dia
  await expireUnpaidOrders(db, now)
  const [cart] = await db.select().from(s.cart).where(eq(s.cart.id, cartId))
  if (!cart || cart.completedAt) {
    throw new AppError(AppError.Types.NOT_FOUND, "Tu carrito ya no está disponible.")
  }
  const email = (customer?.email ?? cart.email ?? "").trim().toLowerCase()
  if (!email) {
    throw new AppError(AppError.Types.INVALID_DATA, "Falta tu email.")
  }
  const delivery = cart.delivery ?? {}
  const address = delivery.address
  if (!address?.address_1 || !address.city || !address.first_name) {
    throw new AppError(AppError.Types.INVALID_DATA, "Falta la dirección de entrega.")
  }

  const lines = await db.select().from(s.cartItem).where(eq(s.cartItem.cartId, cartId))
  if (!lines.length) {
    throw new AppError(AppError.Types.INVALID_DATA, "Tu carrito está vacío.")
  }
  const variants = await loadVariants(
    db,
    lines.map((l) => l.variantId)
  )
  for (const l of lines) {
    const v = variants.get(l.variantId)
    if (!v || !v.published) {
      throw new AppError(
        AppError.Types.CONFLICT,
        "Un producto de tu carrito ya no está a la venta. Sacalo para seguir."
      )
    }
  }

  // La fecha, franja e instrucciones elegidas tienen que seguir siendo validas
  const windows = await db.select().from(s.deliveryWindow).where(eq(s.deliveryWindow.isActive, true))
  const local = localNow(undefined, now)
  const meta = {
    delivery_date: delivery.date ?? null,
    delivery_window: delivery.window ?? null,
    delivery_instructions: delivery.instructions ?? null,
  }
  const choiceProblem = deliveryChoiceProblem(meta, {
    today: local.date,
    now: local.time,
    windows: windows.map((w) => ({ starts_at: w.startsAt, ends_at: w.endsAt })),
  })
  if (choiceProblem) {
    throw new AppError(AppError.Types.INVALID_DATA, choiceProblem)
  }

  // Se recotiza con el stock, la ocupacion y la tarifa del momento
  const previous = readQuote(delivery.quote, now.getTime())
  if (!previous || previous.cart_id !== cart.id || previous.address_hash !== addressHash(address)) {
    throw new AppError(AppError.Types.CONFLICT, "Volvé a calcular el envío antes de pagar.")
  }
  const plan = await planCartDelivery(
    db,
    {
      id: cart.id,
      address,
      choice: readDeliveryChoice(meta),
      previous_quote: delivery.quote,
      items: lines.map((l) => ({ variant_id: l.variantId, quantity: l.quantity })),
    },
    local
  )
  if (!plan.ok) {
    throw new AppError(AppError.Types.CONFLICT, plan.message)
  }
  if (plan.quote.total !== previous.amount) {
    await db
      .update(s.cart)
      .set({ delivery: { ...delivery, quote: plan.token } })
      .where(eq(s.cart.id, cart.id))
    throw new AppError(
      AppError.Types.CONFLICT,
      `El envío cambió a ${money(plan.quote.total)}. Revisalo antes de pagar.`
    )
  }

  const subtotal = lines.reduce((sum, l) => sum + variants.get(l.variantId)!.price * l.quantity, 0)
  const shipping = plan.quote.total
  const destination = readQuote(plan.token, null)!
  const orderId = newId("order")
  const expiresAt = new Date(now.getTime() + PAYMENT_MINUTES * 60_000)

  await db.transaction(async (tx) => {
    // Un pedido anterior sin pagar del mismo carrito se reemplaza
    const old = await tx
      .select({ id: s.order.id })
      .from(s.order)
      .where(and(eq(s.order.cartId, cart.id), eq(s.order.status, "pending_payment")))
      .for("update")
    for (const o of old) {
      await releaseReservations(tx, o.id)
      await tx.update(s.order).set({ status: "canceled", canceledAt: now }).where(eq(s.order.id, o.id))
    }
    const paid = await tx
      .select({ id: s.order.id })
      .from(s.order)
      .where(and(eq(s.order.cartId, cart.id), eq(s.order.status, "paid")))
    if (paid.length) {
      throw new AppError(AppError.Types.CONFLICT, "Este carrito ya se pagó.")
    }

    await tx.insert(s.order).values({
      id: orderId,
      cartId: cart.id,
      customerId: customer?.id ?? cart.customerId,
      email,
      status: "pending_payment",
      subtotal,
      shippingTotal: shipping,
      total: subtotal + shipping,
      shippingAddress: address,
      delivery: {
        date: plan.date,
        window: plan.window,
        asap: plan.asap,
        instructions: delivery.instructions ?? null,
        quote: plan.token,
        latitude: destination.latitude,
        longitude: destination.longitude,
        distance_km: plan.quote.distance_km,
      },
      pointId: plan.point_id,
      expiresAt,
    })
    await tx.insert(s.orderItem).values(
      lines.map((l) => {
        const v = variants.get(l.variantId)!
        return {
          id: newId("oitem"),
          orderId,
          variantId: v.id,
          productId: v.product_id,
          productTitle: v.product_title,
          variantTitle: v.variant_title,
          sku: v.sku,
          thumbnail: v.thumbnail,
          quantity: l.quantity,
          unitPrice: v.price,
          metadata: l.metadata,
        }
      })
    )
    await reserve(tx, orderId, plan.point_id, lines, variants)
  })

  return { orderId, total: subtotal + shipping, expiresAt, email }
}

/** Reserva el stock en el punto. Si otro cliente se lo llevo recien, corta con un mensaje claro. */
async function reserve(
  tx: Tx,
  orderId: string,
  pointId: string,
  lines: { variantId: string; quantity: number }[],
  variants: Map<string, { manage_inventory: boolean; title: string }>
) {
  const totals = new Map<string, number>()
  for (const l of lines) {
    if (variants.get(l.variantId)?.manage_inventory)
      totals.set(l.variantId, (totals.get(l.variantId) ?? 0) + l.quantity)
  }
  for (const [variantId, quantity] of Array.from(totals)) {
    const updated = await tx
      .update(s.stockLevel)
      .set({ reserved: sql`${s.stockLevel.reserved} + ${quantity}` })
      .where(
        and(
          eq(s.stockLevel.pointId, pointId),
          eq(s.stockLevel.variantId, variantId),
          sql`${s.stockLevel.quantity} - ${s.stockLevel.reserved} >= ${quantity}`
        )
      )
      .returning({ variantId: s.stockLevel.variantId })
    if (!updated.length) {
      throw new AppError(
        AppError.Types.CONFLICT,
        `Se terminó el stock de "${variants.get(variantId)?.title}". Cambiá la cantidad o sacalo.`
      )
    }
    await tx.insert(s.stockReservation).values({ id: newId("resv"), orderId, pointId, variantId, quantity })
  }
}

/** Libera lo reservado por un pedido (vencido, cancelado o devuelto antes de salir). */
export async function releaseReservations(tx: DbOrTx, orderId: string) {
  const rows = await tx.delete(s.stockReservation).where(eq(s.stockReservation.orderId, orderId)).returning()
  for (const r of rows) {
    await tx
      .update(s.stockLevel)
      .set({ reserved: sql`greatest(${s.stockLevel.reserved} - ${r.quantity}, 0)` })
      .where(and(eq(s.stockLevel.pointId, r.pointId), eq(s.stockLevel.variantId, r.variantId)))
  }
}

/** Vuelve a reservar el stock de un pedido vencido que se termino pagando. false si ya no alcanza. */
async function reserveAgain(tx: Tx, orderId: string, pointId: string): Promise<boolean> {
  const items = await tx.select().from(s.orderItem).where(eq(s.orderItem.orderId, orderId))
  const variants = await loadVariants(tx, items.map((i) => i.variantId!).filter(Boolean))
  try {
    await tx.transaction(async (inner) => {
      await reserve(
        inner,
        orderId,
        pointId,
        items.filter((i) => i.variantId).map((i) => ({ variantId: i.variantId!, quantity: i.quantity })),
        variants
      )
    })
    return true
  } catch {
    return false
  }
}

export type PaymentOutcome = "paid" | "already_paid" | "refund_needed" | "ignored"

/**
 * Registra un pago aprobado (del webhook, de la vuelta de Mercado Pago o del
 * control periodico). Es idempotente: el mismo pago dos veces no duplica nada.
 * Exige que el pago sea por este pedido y por el total. Si el pedido habia
 * vencido y el stock ya no alcanza, avisa que hay que devolver el dinero.
 */
export async function confirmPayment(
  db: DbOrTx,
  payment: MpPayment,
  now = new Date()
): Promise<{ outcome: PaymentOutcome; orderId: string | null }> {
  const orderId = payment.external_reference ?? null
  if (!orderId || (payment.status !== "approved" && payment.status !== "authorized")) {
    return { outcome: "ignored", orderId }
  }
  const outcome = await db.transaction(async (tx) => {
    const [order] = await tx.select().from(s.order).where(eq(s.order.id, orderId)).for("update")
    if (!order) return "ignored" as const
    const amount = Number(payment.transaction_amount)
    if (
      (payment.currency_id && payment.currency_id !== "ARS") ||
      !Number.isFinite(amount) ||
      amount + 0.5 < order.total
    ) {
      console.error(`Pago ${payment.id} no coincide con el pedido ${order.id}: ${amount} ${payment.currency_id}`)
      if (!Number.isFinite(amount)) return "ignored" as const
      // Entro dinero que no alcanza para el pedido: que lo vea una persona (una vez por pago)
      const [created] = await tx
        .insert(s.payment)
        .values({
          id: newId("pay"),
          orderId,
          providerPaymentId: String(payment.id),
          status: payment.status,
          amount: Math.round(amount),
        })
        .onConflictDoNothing()
        .returning({ id: s.payment.id })
      if (created) {
        await notify(
          tx,
          `Pago incompleto del pedido #${order.displayId}`,
          `Entraron ${money(Math.round(amount))} de ${money(order.total)} (pago ${payment.id}). Revisalo en Mercado Pago.`
        )
      }
      return "ignored" as const
    }
    await tx
      .insert(s.payment)
      .values({
        id: newId("pay"),
        orderId,
        providerPaymentId: String(payment.id),
        status: payment.status,
        amount: Math.round(amount),
      })
      .onConflictDoUpdate({
        target: [s.payment.provider, s.payment.providerPaymentId],
        set: { status: payment.status },
      })
    if (order.status === "paid" || order.status === "refunded") {
      if (order.mpPaymentId && order.mpPaymentId !== String(payment.id)) {
        await notify(
          tx,
          `Pago repetido del pedido #${order.displayId}`,
          `El cliente pagó dos veces. Se devuelve el pago ${payment.id}.`
        )
        return "refund_needed" as const
      }
      return "already_paid" as const
    }
    if (order.status !== "pending_payment") {
      // Pedido vencido o reemplazado que igual se pago: si el carrito ya tiene otro pedido, o no hay stock, se devuelve
      const live = order.cartId
        ? await tx
            .select({ id: s.order.id })
            .from(s.order)
            .where(and(eq(s.order.cartId, order.cartId), inArray(s.order.status, ["pending_payment", "paid"])))
        : []
      if (live.length || !(await reserveAgain(tx, order.id, order.pointId))) {
        await notify(
          tx,
          `Pago del pedido #${order.displayId} devuelto`,
          "El pago entró después de que el pedido venció o se reemplazó. Se devuelve el dinero."
        )
        return "refund_needed" as const
      }
    }
    await tx
      .update(s.order)
      .set({ status: "paid", paidAt: now, mpPaymentId: String(payment.id), expiresAt: null, canceledAt: null })
      .where(eq(s.order.id, order.id))
    if (order.cartId) {
      await tx.update(s.cart).set({ completedAt: now }).where(eq(s.cart.id, order.cartId))
    }
    await createDelivery(tx, { ...order, status: "paid" })
    await notify(tx, `Pedido nuevo #${order.displayId}`, `${order.email} · ${money(order.total)}`, "all")
    return "paid" as const
  })
  if (outcome === "paid") {
    await sendOrderEmail(db, orderId)
  }
  return { outcome, orderId }
}

async function notify(tx: DbOrTx, title: string, body: string, audience: "all" | "admin" = "admin") {
  await tx.insert(s.notification).values({ id: newId("ntf"), title, body, audience })
}

type OrderRow = typeof s.order.$inferSelect

/** Ficha de entrega del pedido para el Guardian: que preparar, a donde y cuando. */
async function createDelivery(tx: Tx, order: OrderRow) {
  const existing = await tx.select({ id: s.delivery.id }).from(s.delivery).where(eq(s.delivery.orderId, order.id))
  if (existing.length) return
  const items = await tx.select().from(s.orderItem).where(eq(s.orderItem.orderId, order.id))
  const [point] = await tx.select().from(s.partnerPoint).where(eq(s.partnerPoint.id, order.pointId))
  const d = order.delivery as {
    date: string
    window: { starts_at: string; ends_at: string }
    instructions?: string | null
    latitude?: number
    longitude?: number
    distance_km?: number | null
  }
  const today = localNow().date
  const a = order.shippingAddress
  const id = newId("dlv")
  const status = d.date > today ? "scheduled" : "received"
  await tx.insert(s.delivery).values({
    id,
    orderId: order.id,
    orderDisplayId: order.displayId,
    items: {
      lines: items.map((i) => ({
        title: i.productTitle,
        quantity: i.quantity,
        role: i.metadata?.gift_box_role ?? "single",
        box_id: i.metadata?.gift_box_id ?? null,
        message: i.metadata?.gift_message ?? null,
      })),
    },
    status,
    pointId: order.pointId,
    pickupName: point?.name ?? "Punto",
    pickupAddress: point?.address ?? null,
    scheduledDate: d.date,
    windowStartsAt: d.window.starts_at,
    windowEndsAt: d.window.ends_at,
    recipientName: [a.first_name, a.last_name].filter(Boolean).join(" ") || order.email,
    recipientPhone: a.phone ?? null,
    address: {
      address_1: [a.address_1, a.address_2].filter(Boolean).join(" "),
      city: a.city,
      province: a.province ?? null,
      postal_code: a.postal_code ?? null,
      country_code: "ar",
    },
    latitude: d.latitude ?? null,
    longitude: d.longitude ?? null,
    specialInstructions: d.instructions ?? null,
    distanceKm: d.distance_km ?? null,
    estimatedCost: order.shippingTotal,
  })
  await tx
    .insert(s.deliveryEvent)
    .values({ id: newId("dlvev"), deliveryId: id, fromStatus: null, toStatus: status, note: "Pedido pagado" })
}

async function sendOrderEmail(db: DbOrTx, orderId: string) {
  const [order] = await db.select().from(s.order).where(eq(s.order.id, orderId))
  if (!order) return
  const items = await db.select().from(s.orderItem).where(eq(s.orderItem.orderId, orderId))
  const d = order.delivery as { date?: string; window?: { starts_at: string; ends_at: string } }
  const a = order.shippingAddress
  await sendEmailQuietly(
    order.email,
    renderOrderPlaced({
      display_id: order.displayId,
      currency_code: "ars",
      total: order.total,
      shipping_total: order.shippingTotal,
      customer_name: a.first_name,
      items: items
        .filter((i) => i.metadata?.gift_box_role !== "box")
        .map((i) => ({
          title: i.productTitle,
          quantity: i.quantity,
          unit_price: i.unitPrice,
          gift_message: i.metadata?.gift_message ?? null,
        })),
      delivery: {
        address: [a.address_1, a.city].filter(Boolean).join(", "),
        date: d.date ?? null,
        window: d.window ? `${d.window.starts_at} a ${d.window.ends_at} h` : null,
      },
      storefront_url: `${baseUrl()}/ar`,
    })
  )
}

/** Vence los pedidos que no se pagaron a tiempo y libera su stock. */
export async function expireUnpaidOrders(db: DbOrTx, now = new Date()): Promise<string[]> {
  const due = await db
    .select({ id: s.order.id })
    .from(s.order)
    .where(and(eq(s.order.status, "pending_payment"), lt(s.order.expiresAt, now)))
  const expired: string[] = []
  for (const { id } of due) {
    await db.transaction(async (tx) => {
      const [o] = await tx.select().from(s.order).where(eq(s.order.id, id)).for("update")
      if (o?.status !== "pending_payment") return
      await releaseReservations(tx, id)
      await tx.update(s.order).set({ status: "expired" }).where(eq(s.order.id, id))
      expired.push(id)
    })
  }
  return expired
}

/**
 * Pedidos de los ultimos dos dias que fueron a Mercado Pago y no figuran
 * pagados, tambien los vencidos o reemplazados: si se pagaron y el aviso se
 * perdio, el control diario los encuentra (y los entrega o devuelve el dinero).
 */
export async function pendingOrders(db: DbOrTx, now = new Date()) {
  return db
    .select({ id: s.order.id })
    .from(s.order)
    .where(
      and(
        inArray(s.order.status, ["pending_payment", "expired", "canceled"]),
        isNotNull(s.order.mpPreferenceId),
        gt(s.order.createdAt, new Date(now.getTime() - 48 * 3600_000))
      )
    )
    .limit(200)
}

export async function orderStatuses(db: DbOrTx, ids: string[]) {
  if (!ids.length) return []
  return db.select({ id: s.order.id, status: s.order.status }).from(s.order).where(inArray(s.order.id, ids))
}
