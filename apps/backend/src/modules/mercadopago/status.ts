import { PaymentSessionStatus } from "@medusajs/framework/types"
import { createHmac, timingSafeEqual } from "crypto"

export type MpPayment = {
  id: number | string
  status: string
  status_detail?: string
  transaction_amount: number
  currency_id?: string
  external_reference?: string | null
  date_approved?: string | null
}

/**
 * Estado de la sesion de pago de Medusa segun los pagos de Mercado Pago.
 * Con Checkout Pro el cobro se acredita al aprobarse, asi que "approved" ya
 * es un pago capturado.
 */
export function sessionStatusFor(payments: Pick<MpPayment, "status">[]): PaymentSessionStatus {
  if (payments.some((p) => p.status === "approved" || p.status === "authorized")) {
    return "captured"
  }
  if (payments.some((p) => ["pending", "in_process", "in_mediation"].includes(p.status))) {
    return "pending"
  }
  if (payments.some((p) => ["rejected", "cancelled"].includes(p.status))) {
    // Un rechazo no cierra la compra: el cliente puede volver a intentar con otro medio
    return "requires_more"
  }
  return "requires_more"
}

/** Un pago aprobado que despues se devolvio o contracargo ya no cuenta. */
export function approvedPayment(payments: MpPayment[]): MpPayment | undefined {
  return payments.find((p) => p.status === "approved" || p.status === "authorized")
}

/**
 * Verifica la firma x-signature de las notificaciones de Mercado Pago:
 * HMAC-SHA256 con la clave secreta sobre "id:<data.id>;request-id:<x-request-id>;ts:<ts>;".
 */
export function verifySignature(input: {
  secret: string
  signatureHeader?: string
  requestId?: string
  dataId?: string
}): boolean {
  if (!input.signatureHeader) {
    return false
  }
  const parts = Object.fromEntries(
    input.signatureHeader.split(",").map((p) => {
      const [k, ...v] = p.trim().split("=")
      return [k, v.join("=")]
    })
  )
  if (!parts.ts || !parts.v1) {
    return false
  }
  const manifest = `id:${input.dataId?.toLowerCase() ?? ""};request-id:${input.requestId ?? ""};ts:${parts.ts};`
  const expected = createHmac("sha256", input.secret).update(manifest).digest("hex")
  const a = Buffer.from(expected)
  const b = Buffer.from(parts.v1)
  return a.length === b.length && timingSafeEqual(a, b)
}

export function signatureFor(secret: string, dataId: string, requestId: string, ts: string): string {
  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${ts};`
  return `ts=${ts},v1=${createHmac("sha256", secret).update(manifest).digest("hex")}`
}
