import { createHmac, timingSafeEqual } from "crypto"

/**
 * Codigo del QR del regalo. Se calcula a partir del id del pedido y de un
 * secreto del servidor, asi no hace falta guardar nada: el codigo identifica
 * el pedido y nadie puede inventar el de otro. Formato: <id sin prefijo>-<firma>.
 */
const PREFIX = "order_"
const MAC_LENGTH = 12

const mac = (orderId: string, secret: string) =>
  createHmac("sha256", secret).update(`gift:${orderId}`).digest("base64url").slice(0, MAC_LENGTH)

export function giftCodeForOrder(orderId: string, secret: string): string {
  const bare = orderId.startsWith(PREFIX) ? orderId.slice(PREFIX.length) : orderId
  return `${bare}-${mac(orderId.startsWith(PREFIX) ? orderId : `${PREFIX}${orderId}`, secret)}`
}

/** Devuelve el id del pedido si el codigo es valido; si fue alterado, null. */
export function orderIdFromGiftCode(code: string, secret: string): string | null {
  const cut = code.lastIndexOf("-")
  if (cut <= 0) {
    return null
  }
  const bare = code.slice(0, cut)
  const given = code.slice(cut + 1)
  if (!/^[0-9A-Za-z]+$/.test(bare) || given.length !== MAC_LENGTH) {
    return null
  }
  const orderId = `${PREFIX}${bare}`
  const expected = mac(orderId, secret)
  const a = Buffer.from(given)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b) ? orderId : null
}

/** Secreto con el que se firman los codigos (el mismo JWT_SECRET del backend). */
export const giftCodeSecret = () => process.env.JWT_SECRET || "supersecret"

/** Direccion publica de la pagina del regalo, la que lleva el QR. */
export function giftUrl(code: string, storefrontUrl: string | undefined, countryCode = "ar") {
  const base = (storefrontUrl || "http://localhost:8000").replace(/\/$/, "")
  return `${base}/${countryCode}/regalo/${code}`
}
