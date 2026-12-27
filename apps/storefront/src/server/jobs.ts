import { and, asc, eq, gte, isNull, lt, lte, or, sql } from "drizzle-orm"

import { changeDeliveryStatus } from "./admin/deliveries"
import { replenishment, points } from "./admin/stock"
import { pruneSessions } from "./auth/sessions"
import { baseUrl } from "./checkout/mercadopago"
import { renewLinkedAccount } from "./checkout/mp-account"
import { expireUnpaidOrders, pendingOrders } from "./checkout/orders"
import { syncOrderPayment } from "./checkout/payment"
import type { DbOrTx } from "./db"
import * as s from "./db/schema"
import { localNow } from "./domain/delivery-engine"
import { renderGiftReminder, renderOrderThanks } from "./domain/email/templates"
import { dueReminder, upcomingMonthDays } from "./domain/gifting/engine/reminders"
import { THANKS_AFTER_MS, THANKS_GIVE_UP_MS } from "./domain/gifting/post-purchase"
import { sendEmail } from "./email/send"
import { newId } from "./ids"
import { pruneCounters } from "./rate-limit"

/**
 * Tareas de mantenimiento. Las corre /api/cron/[tarea] (lo llama Vercel Cron)
 * y algunas tambien se disparan solas cuando hace falta, para no depender de
 * que el cron corra seguido (en el plan gratis de Vercel corre una vez por dia).
 * Todas se pueden repetir sin efectos dobles.
 */

const MONTHS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
]
const emailsOn = () => !!process.env.RESEND_API_KEY && !!process.env.RESEND_FROM

/** Vence los pedidos sin pagar y antes consulta en Mercado Pago los que pueden haberse pagado sin aviso. */
export async function paymentsJob(db: DbOrTx) {
  let synced = 0
  for (const { id } of await pendingOrders(db)) {
    try {
      if (await syncOrderPayment(db, id)) synced++
    } catch (e) {
      console.error(`No se pudo consultar el pago del pedido ${id}:`, (e as Error).message)
    }
  }
  const expired = await expireUnpaidOrders(db)
  return { synced, expired: expired.length }
}

/** Los regalos programados pasan a "Pedido recibido" el dia de su entrega. */
export async function activateScheduledJob(db: DbOrTx, today = localNow().date) {
  const due = await db
    .select({ id: s.delivery.id })
    .from(s.delivery)
    .where(and(eq(s.delivery.status, "scheduled"), lte(s.delivery.scheduledDate, today)))
    .orderBy(asc(s.delivery.scheduledDate))
    .limit(500)
  let moved = 0
  for (const d of due) {
    try {
      await changeDeliveryStatus(db, d.id, { to: "received", note: "Llegó el día de la entrega" }, null)
      moved++
    } catch (e) {
      console.error(`No se pudo activar la entrega ${d.id}:`, (e as Error).message)
    }
  }
  return { moved }
}

/** Agradecimiento a las 24 horas de pagar; en la primera compra, con la bienvenida. */
export async function thanksJob(db: DbOrTx, now = Date.now()) {
  if (!emailsOn()) return { sent: 0 }
  const due = await db
    .select({ order: s.order, firstName: s.customer.firstName })
    .from(s.order)
    .leftJoin(s.customer, eq(s.customer.id, s.order.customerId))
    .where(
      and(
        eq(s.order.status, "paid"),
        isNull(s.order.thankedAt),
        lte(s.order.paidAt, new Date(now - THANKS_AFTER_MS)),
        gte(s.order.paidAt, new Date(now - THANKS_GIVE_UP_MS))
      )
    )
    .limit(300)
  let sent = 0
  for (const { order, firstName } of due) {
    // Se marca antes de mandar: si dos pasadas se cruzan, sale un solo mail
    const [claimed] = await db
      .update(s.order)
      .set({ thankedAt: new Date() })
      .where(and(eq(s.order.id, order.id), isNull(s.order.thankedAt)))
      .returning({ id: s.order.id })
    if (!claimed) continue
    const [earlier] = await db
      .select({ id: s.order.id })
      .from(s.order)
      .where(
        and(
          eq(s.order.email, order.email),
          or(eq(s.order.status, "paid"), eq(s.order.status, "refunded")),
          lt(s.order.createdAt, order.createdAt)
        )
      )
      .limit(1)
    try {
      await sendEmail(
        order.email,
        renderOrderThanks({
          display_id: order.displayId,
          customer_name: firstName || null,
          welcome: !earlier,
          storefront_url: baseUrl(),
        })
      )
      sent++
    } catch (e) {
      // Si no salio, se vuelve a intentar en la proxima pasada
      await db.update(s.order).set({ thankedAt: null }).where(eq(s.order.id, order.id))
      console.error(`No se pudo agradecer el pedido ${order.displayId}:`, (e as Error).message)
    }
  }
  return { sent }
}

/** Avisa por email de las fechas importantes que se acercan. Una vez por fecha y por año. */
export async function remindersJob(db: DbOrTx, today = localNow().date) {
  if (!emailsOn()) return { sent: 0 }
  const window = upcomingMonthDays(today, 14)
  const rows = await db
    .select({
      date: s.importantDate,
      recipientName: s.recipient.name,
      email: s.customer.email,
      firstName: s.customer.firstName,
    })
    .from(s.importantDate)
    .innerJoin(s.recipient, eq(s.recipient.id, s.importantDate.recipientId))
    .innerJoin(s.customer, eq(s.customer.id, s.recipient.customerId))
    .where(or(...window.map((w) => and(eq(s.importantDate.month, w.month), eq(s.importantDate.day, w.day)))))
  let sent = 0
  for (const r of rows) {
    const due = dueReminder(
      {
        month: r.date.month,
        day: r.date.day,
        remind_days_before: r.date.remindDaysBefore,
        last_reminded_year: r.date.lastRemindedYear,
      },
      today
    )
    if (!due) continue
    const [year, month, day] = due.occurrence.split("-").map(Number)
    const [claimed] = await db
      .update(s.importantDate)
      .set({ lastRemindedYear: year })
      .where(
        and(
          eq(s.importantDate.id, r.date.id),
          or(isNull(s.importantDate.lastRemindedYear), sql`${s.importantDate.lastRemindedYear} <> ${year}`)
        )
      )
      .returning({ id: s.importantDate.id })
    if (!claimed) continue
    try {
      await sendEmail(
        r.email,
        renderGiftReminder({
          customer_name: r.firstName || null,
          recipient_name: r.recipientName,
          label: r.date.label,
          days_until: due.days_until,
          date_text: `${day} de ${MONTHS[month - 1]}`,
          suggestions_url: `${baseUrl()}/ar/account/personas`,
        })
      )
      sent++
    } catch (e) {
      await db
        .update(s.importantDate)
        .set({ lastRemindedYear: r.date.lastRemindedYear })
        .where(eq(s.importantDate.id, r.date.id))
      console.error(`No se pudo mandar el recordatorio ${r.date.id}:`, (e as Error).message)
    }
  }
  return { sent }
}

/** Deja en la campana un resumen de lo que hay que reponer. */
export async function lowStockJob(db: DbOrTx) {
  const lines = await replenishment(db)
  if (!lines.length) return { lines: 0 }
  const names = new Map((await points(db)).map((p) => [p.id, p.name]))
  const byPoint = new Map<string, number>()
  for (const l of lines) {
    const name = names.get(l.location_id) ?? l.location_id
    byPoint.set(name, (byPoint.get(name) ?? 0) + 1)
  }
  await db.insert(s.notification).values({
    id: newId("ntf"),
    title: `Reposición: ${lines.length} ${lines.length === 1 ? "producto" : "productos"} bajo el mínimo`,
    body: `${[...byPoint].map(([n, c]) => `${n}: ${c}`).join(", ")}. Detalle en Stock > Reposición.`,
    audience: "admin",
  })
  return { lines: lines.length }
}

/** Borra sesiones vencidas, contadores viejos, avisos de hace meses y links de clave vencidos. */
export async function cleanupJob(db: DbOrTx, now = new Date()) {
  await pruneSessions(db, now)
  await pruneCounters(db, now)
  await db.delete(s.notification).where(lt(s.notification.createdAt, new Date(now.getTime() - 90 * 86_400_000)))
  await db.delete(s.authToken).where(lt(s.authToken.expiresAt, new Date(now.getTime() - 86_400_000)))
  return { ok: true }
}

/** Renueva la cuenta de Mercado Pago vinculada antes de que venza; si no puede, avisa con tiempo. */
export async function mercadoPagoJob(db: DbOrTx) {
  try {
    return { account: await renewLinkedAccount(db) }
  } catch (e) {
    console.error("No se pudo renovar Mercado Pago:", (e as Error).message)
    await db.insert(s.notification).values({
      id: newId("ntf"),
      title: "Volvé a vincular Mercado Pago",
      body: "No se pudo renovar la conexión con la cuenta. Entrá a Mercado Pago en el panel y vinculala de nuevo.",
      audience: "admin",
    })
    return { account: "error" }
  }
}

export const JOBS = {
  mercadopago: mercadoPagoJob,
  pagos: paymentsJob,
  entregas: activateScheduledJob,
  agradecimientos: thanksJob,
  recordatorios: remindersJob,
  reposicion: lowStockJob,
  limpieza: cleanupJob,
} as const

export type JobName = keyof typeof JOBS

/** Todas, en orden. Es lo que corre el cron diario. */
export async function dailyJobs(db: DbOrTx) {
  const results: Record<string, unknown> = {}
  for (const [name, job] of Object.entries(JOBS)) {
    try {
      results[name] = await (job as (db: DbOrTx) => Promise<unknown>)(db)
    } catch (e) {
      console.error(`Fallo la tarea ${name}:`, (e as Error).message)
      results[name] = { error: true }
    }
  }
  return results
}
