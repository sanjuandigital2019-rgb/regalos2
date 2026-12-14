import { and, asc, desc, eq, gte, inArray, lte, sql } from "drizzle-orm"

import type { DbOrTx, Tx } from "../db"
import * as s from "../db/schema"
import { type DeliveryStatus, statusChangeError } from "../domain/delivery-status"
import { renderOrderDelivered } from "../domain/email/templates"
import { orderFullyDelivered } from "../domain/gifting/post-purchase"
import { sendEmailQuietly } from "../email/send"
import { AppError } from "../errors"
import { newId } from "../ids"
import { baseUrl } from "../checkout/mercadopago"
import { releaseReservations } from "../checkout/orders"

export type DeliveryFilters = {
  status?: DeliveryStatus[]
  pointId?: string
  from?: string
  to?: string
}

export async function listDeliveries(db: DbOrTx, f: DeliveryFilters = {}, limit = 200) {
  const where = [
    f.status?.length ? inArray(s.delivery.status, f.status) : undefined,
    f.pointId ? eq(s.delivery.pointId, f.pointId) : undefined,
    f.from ? gte(s.delivery.scheduledDate, f.from) : undefined,
    f.to ? lte(s.delivery.scheduledDate, f.to) : undefined,
  ].filter(Boolean)
  return db
    .select()
    .from(s.delivery)
    .where(where.length ? and(...where) : undefined)
    .orderBy(asc(s.delivery.scheduledDate), asc(s.delivery.windowStartsAt))
    .limit(limit)
}

export async function deliveryDetail(db: DbOrTx, id: string) {
  const [d] = await db.select().from(s.delivery).where(eq(s.delivery.id, id))
  if (!d) return null
  const [events, [order]] = await Promise.all([
    db
      .select()
      .from(s.deliveryEvent)
      .where(eq(s.deliveryEvent.deliveryId, id))
      .orderBy(desc(s.deliveryEvent.createdAt)),
    db
      .select({ email: s.order.email, total: s.order.total, status: s.order.status })
      .from(s.order)
      .where(eq(s.order.id, d.orderId)),
  ])
  return { ...d, events, order: order ?? null }
}

export type StatusChange = {
  to: DeliveryStatus
  note?: string | null
  problemReason?: string | null
  carrierName?: string | null
  trackingUrl?: string | null
  actualCost?: number | null
}

/** Descuenta del stock lo que el pedido tenia reservado: sale del punto. */
async function consumeReservations(tx: Tx, orderId: string, actorId: string | null) {
  const rows = await tx.delete(s.stockReservation).where(eq(s.stockReservation.orderId, orderId)).returning()
  for (const r of rows) {
    const [level] = await tx
      .update(s.stockLevel)
      .set({
        quantity: sql`greatest(${s.stockLevel.quantity} - ${r.quantity}, 0)`,
        reserved: sql`greatest(${s.stockLevel.reserved} - ${r.quantity}, 0)`,
      })
      .where(and(eq(s.stockLevel.pointId, r.pointId), eq(s.stockLevel.variantId, r.variantId)))
      .returning({ quantity: s.stockLevel.quantity })
    await tx.insert(s.stockMovement).values({
      id: newId("smov"),
      variantId: r.variantId,
      pointId: r.pointId,
      kind: "sale",
      quantityDelta: -r.quantity,
      quantityAfter: level?.quantity ?? 0,
      reference: orderId,
      actorId,
    })
  }
}

const validUrl = (url: string | null | undefined) => {
  if (!url) return null
  try {
    const u = new URL(url)
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null
  } catch {
    return null
  }
}

/**
 * Cambia el estado de una entrega (lo hace el Guardian). Al salir del punto
 * se descuenta el stock reservado; al cancelar antes de salir se libera. Un
 * problema avisa en la campana; al entregar se avisa al comprador.
 */
export async function changeDeliveryStatus(db: DbOrTx, id: string, input: StatusChange, actorId: string | null) {
  const delivered = await db.transaction(async (tx) => {
    const [d] = await tx.select().from(s.delivery).where(eq(s.delivery.id, id)).for("update")
    if (!d) throw new AppError(AppError.Types.NOT_FOUND, "No encontramos esa entrega.")
    const carrier = input.carrierName?.trim() || d.carrierName
    const problem = statusChangeError({
      from: d.status,
      to: input.to,
      previous: d.previousStatus,
      problem_reason: input.problemReason,
      carrier_name: carrier,
    })
    if (problem) throw new AppError(AppError.Types.INVALID_DATA, problem)
    if (input.trackingUrl && !validUrl(input.trackingUrl)) {
      throw new AppError(AppError.Types.INVALID_DATA, "El link de seguimiento no es válido.")
    }
    if (
      input.actualCost != null &&
      (!Number.isInteger(input.actualCost) || input.actualCost < 0 || input.actualCost > 10_000_000)
    ) {
      throw new AppError(AppError.Types.INVALID_DATA, "Revisá el costo real del envío.")
    }

    const leavingProblem = d.status === "problem"
    await tx
      .update(s.delivery)
      .set({
        status: input.to,
        previousStatus: input.to === "problem" ? d.status : null,
        problemReason:
          input.to === "problem" ? input.problemReason!.trim().slice(0, 500) : leavingProblem ? null : d.problemReason,
        ...(input.carrierName?.trim() ? { carrierName: input.carrierName.trim().slice(0, 80) } : {}),
        ...(input.trackingUrl !== undefined ? { trackingUrl: validUrl(input.trackingUrl) } : {}),
        ...(input.actualCost != null ? { actualCost: input.actualCost } : {}),
        ...(actorId && !d.guardianUserId ? { guardianUserId: actorId } : {}),
        ...(input.to === "delivered" ? { deliveredAt: new Date() } : {}),
      })
      .where(eq(s.delivery.id, id))
    await tx.insert(s.deliveryEvent).values({
      id: newId("dlvev"),
      deliveryId: id,
      fromStatus: d.status,
      toStatus: input.to,
      note:
        input.to === "problem" ? input.problemReason!.trim().slice(0, 500) : input.note?.trim().slice(0, 500) ?? null,
      actorId,
    })

    if (input.to === "shipped") {
      await consumeReservations(tx, d.orderId, actorId)
    }
    if (input.to === "cancelled") {
      await releaseReservations(tx, d.orderId)
    }
    if (input.to === "problem") {
      await tx.insert(s.notification).values({
        id: newId("ntf"),
        title: `Problema en el pedido #${d.orderDisplayId ?? ""}`,
        body: `${d.pickupName}: ${input.problemReason!.trim().slice(0, 300)}`,
        audience: "all",
      })
    }
    return input.to === "delivered" ? d.orderId : null
  })
  if (delivered) {
    await notifyDelivered(db, delivered)
  }
}

/** Avisa al comprador que el regalo llego (una vez, cuando llegaron todas las entregas del pedido). */
async function notifyDelivered(db: DbOrTx, orderId: string) {
  const deliveries = await db
    .select({ status: s.delivery.status, recipient: s.delivery.recipientName })
    .from(s.delivery)
    .where(eq(s.delivery.orderId, orderId))
  if (!orderFullyDelivered(deliveries)) return
  const [claimed] = await db
    .update(s.order)
    .set({ deliveredEmailAt: new Date() })
    .where(and(eq(s.order.id, orderId), sql`${s.order.deliveredEmailAt} is null`))
    .returning()
  if (!claimed) return
  let buyerName: string | null = null
  if (claimed.customerId) {
    const [c] = await db
      .select({ firstName: s.customer.firstName })
      .from(s.customer)
      .where(eq(s.customer.id, claimed.customerId))
    buyerName = c?.firstName || null
  }
  await sendEmailQuietly(
    claimed.email,
    renderOrderDelivered({
      display_id: claimed.displayId,
      customer_name: buyerName,
      recipient_name: deliveries[0]?.recipient ?? null,
      storefront_url: baseUrl(),
    })
  )
}
