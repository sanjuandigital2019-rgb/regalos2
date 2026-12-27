import { createHmac, timingSafeEqual } from "crypto"

import type { DbOrTx } from "../db"
import { MercadoPagoClient } from "../domain/mercadopago/client"
import { linkedAccessToken } from "./mp-account"

type Env = Record<string, string | undefined>

/**
 * Cliente de Mercado Pago: con la cuenta vinculada desde el panel o, si no
 * hay, con MERCADOPAGO_ACCESS_TOKEN. null si no hay ninguna de las dos.
 */
export async function mercadoPago(db: DbOrTx, env: Env = process.env): Promise<MercadoPagoClient | null> {
  const accessToken = (await linkedAccessToken(db)) ?? env.MERCADOPAGO_ACCESS_TOKEN?.trim()
  return accessToken ? new MercadoPagoClient({ accessToken }) : null
}

export const maxInstallments = (env: Env = process.env) => {
  const n = Number(env.MERCADOPAGO_MAX_INSTALLMENTS)
  return Number.isInteger(n) && n > 0 ? n : undefined
}

/** URL publica de la tienda (sin barra final). */
export const baseUrl = (env: Env = process.env) =>
  (env.NEXT_PUBLIC_BASE_URL || (env.VERCEL_URL ? `https://${env.VERCEL_URL}` : "http://localhost:8000")).replace(
    /\/$/,
    ""
  )

/**
 * Firma propia de la URL de avisos de cada pedido. Mercado Pago la devuelve
 * tal cual, asi que alcanza para saber que el aviso es de un pedido nuestro
 * sin depender de la clave secreta de la aplicacion.
 */
function noticeSignature(orderId: string, env: Env = process.env): string | null {
  if (!env.SESSION_SECRET) return null
  const secret = createHmac("sha256", env.SESSION_SECRET).update("mercadopago-aviso").digest()
  return createHmac("sha256", secret).update(orderId).digest("base64url")
}

export function noticeUrl(base: string, orderId: string, env?: Env): string {
  const url = new URL(`${base}/api/webhooks/mercadopago`)
  const signature = noticeSignature(orderId, env)
  if (signature) {
    url.searchParams.set("pedido", orderId)
    url.searchParams.set("firma", signature)
  }
  return url.toString()
}

export function validNotice(orderId: string | null | undefined, signature: string | null | undefined, env?: Env) {
  const expected = orderId ? noticeSignature(orderId, env) : null
  if (!expected || !signature) return false
  const a = Buffer.from(expected)
  const b = Buffer.from(signature)
  return a.length === b.length && timingSafeEqual(a, b)
}
