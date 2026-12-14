import { MercadoPagoClient } from "../domain/mercadopago/client"

/** Cliente de Mercado Pago con la clave del entorno, o null si no hay clave. */
export function mercadoPago(env: Record<string, string | undefined> = process.env): MercadoPagoClient | null {
  const accessToken = env.MERCADOPAGO_ACCESS_TOKEN?.trim()
  if (!accessToken) return null
  return new MercadoPagoClient({ accessToken, webhookSecret: env.MERCADOPAGO_WEBHOOK_SECRET })
}

export const maxInstallments = (env: Record<string, string | undefined> = process.env) => {
  const n = Number(env.MERCADOPAGO_MAX_INSTALLMENTS)
  return Number.isInteger(n) && n > 0 ? n : undefined
}

/** URL publica de la tienda (sin barra final). */
export const baseUrl = (env: Record<string, string | undefined> = process.env) =>
  (env.NEXT_PUBLIC_BASE_URL || (env.VERCEL_URL ? `https://${env.VERCEL_URL}` : "http://localhost:8000")).replace(
    /\/$/,
    ""
  )
