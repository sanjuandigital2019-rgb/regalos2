import { MedusaError } from "@medusajs/framework/utils"
import { createHmac, timingSafeEqual } from "crypto"

/**
 * Cotizacion firmada del envio. El backend calcula el precio con el motor y lo
 * guarda en el metodo de envio del carrito firmado: asi el proveedor de envio
 * puede devolver ese precio sin consultar la base, y nadie puede inventarlo.
 */

export type QuotePayload = {
  cart_id: string
  /** Stock location del punto que despacha */
  location_id: string
  amount: number
  /** Vence a los QUOTE_TTL_MS: despues hay que volver a cotizar */
  expires_at: number
  /** Huella de la direccion cotizada (ver addressHash) */
  address_hash: string
  /** Destino segun Google Maps: va firmado para que nadie lo acerque al punto */
  latitude: number
  longitude: number
  /** Dia y franja cotizados (los elegidos o, sin eleccion, los primeros posibles) */
  date: string
  window: { starts_at: string; ends_at: string }
  /** true si el cliente no eligio dia ni franja */
  asap: boolean
}

export const QUOTE_TTL_MS = 6 * 60 * 60 * 1000

/** Clave para firmar: la misma de los codigos de regalo no; una derivada de JWT_SECRET. */
function secret(env: Record<string, string | undefined> = process.env): string {
  const base = env.JWT_SECRET
  if (!base) {
    if (env.NODE_ENV === "production") {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "Falta JWT_SECRET para firmar las cotizaciones de envío."
      )
    }
    return "solo-desarrollo-cotizaciones"
  }
  return createHmac("sha256", base).update("delivery-quote").digest("hex")
}

const encode = (p: QuotePayload) => Buffer.from(JSON.stringify(p)).toString("base64url")

export function signQuote(payload: QuotePayload, env?: Record<string, string | undefined>): string {
  const body = encode(payload)
  const signature = createHmac("sha256", secret(env)).update(body).digest("base64url")
  return `${body}.${signature}`
}

/** Devuelve la cotizacion si la firma es valida y no vencio (now = null no mira el vencimiento). */
export function readQuote(
  token: unknown,
  now: number | null = Date.now(),
  env?: Record<string, string | undefined>
): QuotePayload | null {
  if (typeof token !== "string" || token.length > 2000) return null
  const [body, signature] = token.split(".")
  if (!body || !signature) return null
  const expected = Buffer.from(createHmac("sha256", secret(env)).update(body).digest("base64url"))
  const given = Buffer.from(signature)
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString()) as QuotePayload
    if (typeof payload.amount !== "number" || payload.amount < 0 || (now !== null && payload.expires_at < now))
      return null
    return payload
  } catch {
    return null
  }
}
