import { eq } from "drizzle-orm"

import type { DbOrTx } from "../db"
import * as s from "../db/schema"
import { approvedPayment, type MpPayment, verifySignature } from "../domain/mercadopago/status"
import { AppError } from "../errors"
import { newId } from "../ids"
import { testPaymentAllowed } from "../lib/sale-rules"
import { baseUrl, maxInstallments, mercadoPago } from "./mercadopago"
import { type CheckoutCustomer, confirmPayment, createOrderFromCart } from "./orders"

/**
 * Crea el pedido y devuelve a donde mandar al cliente: el pago de Mercado
 * Pago o, en desarrollo sin credenciales, la confirmacion del pago de prueba.
 */
export async function startPayment(db: DbOrTx, cartId: string, customer: CheckoutCustomer, countryCode = "ar") {
  const client = mercadoPago()
  if (!client && !testPaymentAllowed()) {
    throw new AppError(AppError.Types.UNEXPECTED_STATE, "El pago no está disponible en este momento.")
  }
  const order = await createOrderFromCart(db, cartId, customer)
  const base = baseUrl()

  if (!client) {
    // Pago de prueba: solo fuera de produccion (testPaymentAllowed)
    await confirmPayment(db, {
      id: `prueba-${order.orderId}`,
      status: "approved",
      transaction_amount: order.total,
      currency_id: "ARS",
      external_reference: order.orderId,
    })
    return { orderId: order.orderId, redirect: `/${countryCode}/order/${order.orderId}/confirmed` }
  }

  const [row] = await db.select({ displayId: s.order.displayId }).from(s.order).where(eq(s.order.id, order.orderId))
  try {
    const preference = await client.createPreference({
      title: `Pedido #${row.displayId} de RegalarIA`,
      amount: order.total,
      currency: "ars",
      externalReference: order.orderId,
      payerEmail: order.email,
      notificationUrl: base.startsWith("https://") ? `${base}/api/webhooks/mercadopago` : undefined,
      returnUrl: `${base}/api/payment-return?order=${order.orderId}`,
      maxInstallments: maxInstallments(),
      expiresAt: order.expiresAt,
    })
    await db.update(s.order).set({ mpPreferenceId: preference.id }).where(eq(s.order.id, order.orderId))
    const sandbox = (process.env.MERCADOPAGO_ACCESS_TOKEN ?? "").startsWith("TEST-")
    return {
      orderId: order.orderId,
      redirect: sandbox ? preference.sandbox_init_point ?? preference.init_point : preference.init_point,
    }
  } catch (error) {
    console.error("No se pudo crear la preferencia de Mercado Pago:", (error as Error).message)
    throw new AppError(AppError.Types.UNEXPECTED_STATE, "No pudimos iniciar el pago. Probá de nuevo en un momento.")
  }
}

/** Devuelve un pago que no se pudo asignar (pedido vencido sin stock o reemplazado). */
async function refundOrphan(db: DbOrTx, payment: MpPayment) {
  const client = mercadoPago()
  if (!client) return
  try {
    await client.refund(payment.id, Number(payment.transaction_amount))
    await db
      .update(s.payment)
      .set({ status: "refunded", refundedAmount: Math.round(Number(payment.transaction_amount)) })
      .where(eq(s.payment.providerPaymentId, String(payment.id)))
  } catch (error) {
    console.error(`No se pudo devolver el pago ${payment.id}:`, (error as Error).message)
    await db.insert(s.notification).values({
      id: newId("ntf"),
      title: "Devolución pendiente",
      body: `No se pudo devolver el pago ${payment.id} de Mercado Pago. Hacelo desde su panel.`,
      audience: "admin",
    })
  }
}

/** Aplica un pago de Mercado Pago a su pedido. */
export async function applyMpPayment(db: DbOrTx, payment: MpPayment) {
  if (payment.status === "refunded" || payment.status === "charged_back") {
    const [row] = await db
      .update(s.payment)
      .set({ status: payment.status })
      .where(eq(s.payment.providerPaymentId, String(payment.id)))
      .returning({ orderId: s.payment.orderId })
    if (row) {
      await db.insert(s.notification).values({
        id: newId("ntf"),
        title: payment.status === "charged_back" ? "Contracargo en Mercado Pago" : "Pago devuelto en Mercado Pago",
        body: `Pago ${payment.id}. Revisá el pedido antes de entregarlo.`,
        audience: "admin",
      })
    }
    return { outcome: "ignored" as const, orderId: row?.orderId ?? null }
  }
  const result = await confirmPayment(db, payment)
  if (result.outcome === "refund_needed") {
    await refundOrphan(db, payment)
  }
  return result
}

/**
 * Aviso de Mercado Pago (webhook). Solo se acepta con la firma de la clave
 * secreta, y el pago se consulta a la API: nunca se confia en el cuerpo.
 */
export async function handleMpNotification(
  db: DbOrTx,
  input: { dataId: string | null; type: string | null; signature?: string; requestId?: string }
): Promise<{ status: number }> {
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET
  const client = mercadoPago()
  if (!secret || !client) {
    return { status: 503 }
  }
  if (!input.dataId || !/^\d{1,30}$/.test(input.dataId)) {
    return { status: 200 }
  }
  if (
    !verifySignature({ secret, signatureHeader: input.signature, requestId: input.requestId, dataId: input.dataId })
  ) {
    return { status: 401 }
  }
  if (input.type && input.type !== "payment") {
    return { status: 200 }
  }
  const payment = await client.getPayment(input.dataId)
  await applyMpPayment(db, payment)
  return { status: 200 }
}

/** Busca en Mercado Pago los pagos de un pedido y aplica el aprobado (vuelta del cliente y control periodico). */
export async function syncOrderPayment(db: DbOrTx, orderId: string) {
  const client = mercadoPago()
  if (!client) return null
  const payments = await client.searchPayments(orderId)
  const approved = approvedPayment(payments)
  return approved ? applyMpPayment(db, approved) : null
}
