import { and, desc, eq, gte, ilike, inArray, isNull, or, sql } from "drizzle-orm"

import type { DbOrTx } from "../db"
import * as s from "../db/schema"
import { AppError } from "../errors"
import { newId } from "../ids"
import { mercadoPago } from "../checkout/mercadopago"
import { releaseReservations } from "../checkout/orders"
import { hashPassword, passwordProblem } from "../auth/password"
import { closeAllSessions } from "../auth/sessions"
import { normalizeEmail, validEmail } from "../auth/accounts"

// ---------------------------------------------------------------- pedidos

export async function listOrders(db: DbOrTx, filters: { status?: string; q?: string } = {}) {
  const q = filters.q?.trim().slice(0, 80)
  const where = [
    filters.status ? eq(s.order.status, filters.status as (typeof s.ORDER_STATUSES)[number]) : undefined,
    q ? or(ilike(s.order.email, `%${q}%`), /^\d+$/.test(q) ? eq(s.order.displayId, Number(q)) : undefined) : undefined,
  ].filter(Boolean)
  return db
    .select()
    .from(s.order)
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(s.order.createdAt))
    .limit(200)
}

export async function orderDetail(db: DbOrTx, id: string) {
  const [o] = await db.select().from(s.order).where(eq(s.order.id, id))
  if (!o) return null
  const [items, payments, deliveries] = await Promise.all([
    db.select().from(s.orderItem).where(eq(s.orderItem.orderId, id)),
    db.select().from(s.payment).where(eq(s.payment.orderId, id)).orderBy(desc(s.payment.createdAt)),
    db.select().from(s.delivery).where(eq(s.delivery.orderId, id)),
  ])
  return { order: o, items, payments, deliveries }
}

/**
 * Devuelve dinero por Mercado Pago (todo o una parte). Si se devuelve todo,
 * el pedido queda devuelto y se cancelan las entregas que no salieron.
 */
export async function refundOrder(db: DbOrTx, orderId: string, amount: number, actorId: string | null) {
  const [o] = await db.select().from(s.order).where(eq(s.order.id, orderId))
  if (!o || o.status !== "paid")
    throw new AppError(AppError.Types.INVALID_DATA, "Solo se pueden devolver pedidos pagados.")
  const left = o.total - o.refundedTotal
  if (!Number.isInteger(amount) || amount <= 0 || amount > left) {
    throw new AppError(
      AppError.Types.INVALID_DATA,
      `El monto tiene que estar entre $1 y $${left.toLocaleString("es-AR")}.`
    )
  }
  const [pay] = await db
    .select()
    .from(s.payment)
    .where(and(eq(s.payment.orderId, orderId), inArray(s.payment.status, ["approved", "authorized"])))
    .orderBy(desc(s.payment.createdAt))
    .limit(1)
  if (!pay) throw new AppError(AppError.Types.CONFLICT, "No encontramos el pago aprobado de este pedido.")

  if (!pay.providerPaymentId.startsWith("prueba-")) {
    const client = await mercadoPago(db)
    if (!client) throw new AppError(AppError.Types.UNEXPECTED_STATE, "Falta configurar Mercado Pago para devolver.")
    try {
      await client.refund(pay.providerPaymentId, amount, `panel-${o.refundedTotal}`)
    } catch (error) {
      console.error("Devolucion fallida:", (error as Error).message)
      throw new AppError(
        AppError.Types.UNEXPECTED_STATE,
        "Mercado Pago no aceptó la devolución. Revisá el saldo de la cuenta o probá desde su panel."
      )
    }
  }

  const full = amount === left
  await db.transaction(async (tx) => {
    await tx
      .update(s.payment)
      .set({ refundedAmount: sql`${s.payment.refundedAmount} + ${amount}` })
      .where(eq(s.payment.id, pay.id))
    const done = await tx
      .update(s.order)
      .set({
        refundedTotal: sql`${s.order.refundedTotal} + ${amount}`,
        ...(full ? { status: "refunded" as const, canceledAt: new Date() } : {}),
      })
      // Dos clics a la vez son la misma devolucion en Mercado Pago: se anota una sola
      .where(and(eq(s.order.id, orderId), eq(s.order.refundedTotal, o.refundedTotal)))
      .returning({ id: s.order.id })
    if (!done.length) throw new AppError(AppError.Types.CONFLICT, "Esa devolución ya se hizo. Actualizá la página.")
    if (full) {
      const open = await tx
        .select()
        .from(s.delivery)
        .where(
          and(
            eq(s.delivery.orderId, orderId),
            inArray(s.delivery.status, ["scheduled", "received", "preparing", "ready_for_pickup", "problem"])
          )
        )
      for (const d of open) {
        await tx.update(s.delivery).set({ status: "cancelled", previousStatus: null }).where(eq(s.delivery.id, d.id))
        await tx
          .insert(s.deliveryEvent)
          .values({
            id: newId("dlvev"),
            deliveryId: d.id,
            fromStatus: d.status,
            toStatus: "cancelled",
            note: "Pedido devuelto",
            actorId,
          })
      }
      await releaseReservations(tx, orderId)
    }
  })
  return full
}

/** Cancela un pedido que todavia no se pago (libera el stock reservado). */
export async function cancelUnpaidOrder(db: DbOrTx, orderId: string) {
  await db.transaction(async (tx) => {
    const [o] = await tx.select().from(s.order).where(eq(s.order.id, orderId)).for("update")
    if (!o || o.status !== "pending_payment")
      throw new AppError(AppError.Types.INVALID_DATA, "Solo se cancelan así los pedidos sin pagar.")
    await releaseReservations(tx, orderId)
    await tx.update(s.order).set({ status: "canceled", canceledAt: new Date() }).where(eq(s.order.id, orderId))
  })
}

// ---------------------------------------------------------------- clientes

export async function listCustomers(db: DbOrTx, q = "") {
  const search = q.trim().slice(0, 80)
  const orders = db
    .select({
      customerId: s.order.customerId,
      count: sql<number>`count(*)::int`.as("count"),
      spent: sql<number>`coalesce(sum(${s.order.total}), 0)::int`.as("spent"),
    })
    .from(s.order)
    .where(eq(s.order.status, "paid"))
    .groupBy(s.order.customerId)
    .as("o")
  return db
    .select({ customer: s.customer, orders: orders.count, spent: orders.spent })
    .from(s.customer)
    .leftJoin(orders, eq(orders.customerId, s.customer.id))
    .where(
      search
        ? or(
            ilike(s.customer.email, `%${search}%`),
            ilike(s.customer.firstName, `%${search}%`),
            ilike(s.customer.lastName, `%${search}%`)
          )
        : undefined
    )
    .orderBy(desc(s.customer.createdAt))
    .limit(300)
}

// ---------------------------------------------------------------- equipo

export async function listTeam(db: DbOrTx) {
  return db
    .select({
      id: s.staffUser.id,
      email: s.staffUser.email,
      name: s.staffUser.name,
      role: s.staffUser.role,
      isActive: s.staffUser.isActive,
      createdAt: s.staffUser.createdAt,
    })
    .from(s.staffUser)
    .orderBy(s.staffUser.name)
}

export async function inviteStaff(
  db: DbOrTx,
  input: { email: string; name: string; role: "admin" | "guardian"; password: string }
) {
  const email = normalizeEmail(input.email)
  if (!validEmail(email)) throw new AppError(AppError.Types.INVALID_DATA, "Revisá el email.")
  const problem = passwordProblem(input.password)
  if (problem) throw new AppError(AppError.Types.INVALID_DATA, problem)
  if (!["admin", "guardian"].includes(input.role)) throw new AppError(AppError.Types.INVALID_DATA, "Elegí el rol.")
  const [dup] = await db.select({ id: s.staffUser.id }).from(s.staffUser).where(eq(s.staffUser.email, email))
  if (dup) throw new AppError(AppError.Types.CONFLICT, "Ya hay alguien del equipo con ese email.")
  await db.insert(s.staffUser).values({
    id: newId("staff"),
    email,
    name: input.name.trim().slice(0, 80),
    role: input.role,
    passwordHash: await hashPassword(input.password),
  })
}

/** Cambia rol o estado. Nadie se puede sacar a si mismo el rol de administrador ni dejar sin administradores. */
export async function updateStaff(
  db: DbOrTx,
  actorId: string,
  id: string,
  input: { role?: "admin" | "guardian"; isActive?: boolean }
) {
  if (id === actorId && (input.role === "guardian" || input.isActive === false)) {
    throw new AppError(AppError.Types.NOT_ALLOWED, "No podés quitarte tu propio acceso de administrador.")
  }
  await db.transaction(async (tx) => {
    await tx
      .update(s.staffUser)
      .set({
        ...(input.role ? { role: input.role } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      })
      .where(eq(s.staffUser.id, id))
    const [{ admins }] = await tx
      .select({ admins: sql<number>`count(*)::int` })
      .from(s.staffUser)
      .where(and(eq(s.staffUser.role, "admin"), eq(s.staffUser.isActive, true)))
    if (admins < 1) throw new AppError(AppError.Types.NOT_ALLOWED, "Tiene que quedar al menos un administrador activo.")
    if (input.isActive === false || input.role) await closeAllSessions(tx, "staff", id)
  })
}

// ---------------------------------------------------------------- campana

export async function listNotifications(db: DbOrTx, role: "admin" | "guardian", limit = 30) {
  return db
    .select()
    .from(s.notification)
    .where(role === "admin" ? undefined : eq(s.notification.audience, "all"))
    .orderBy(desc(s.notification.createdAt))
    .limit(limit)
}

export async function unreadCount(db: DbOrTx, role: "admin" | "guardian") {
  const since = new Date(Date.now() - 30 * 24 * 3600_000)
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(s.notification)
    .where(
      and(
        isNull(s.notification.readAt),
        gte(s.notification.createdAt, since),
        role === "admin" ? undefined : eq(s.notification.audience, "all")
      )
    )
  return n
}

export async function markAllRead(db: DbOrTx, role: "admin" | "guardian") {
  await db
    .update(s.notification)
    .set({ readAt: new Date() })
    .where(and(isNull(s.notification.readAt), role === "admin" ? undefined : eq(s.notification.audience, "all")))
}
