/**
 * Reglas de venta. Un producto que cuesta menos que el minimo no se vende
 * suelto: solo puede ir dentro de una caja de regalo. Las cajas se agregan con
 * su propio flujo (/store/carts/:id/gift-box) y no pasan por esta regla.
 */

export const DEFAULT_MIN_SINGLE_PRICE = 10_000

/** Precio minimo (ARS) para comprar un producto suelto. 0 apaga la regla. */
export function minSingleItemPrice(env: Record<string, string | undefined> = process.env): number {
  const raw = env.MIN_SINGLE_ITEM_PRICE
  if (raw === undefined || raw.trim() === "") {
    return DEFAULT_MIN_SINGLE_PRICE
  }
  const value = Number(raw)
  return Number.isFinite(value) && value > 0 ? value : 0
}

/** true si el producto no se puede comprar suelto por su precio. */
export function isBelowSingleMinimum(input: {
  price: number | null | undefined
  kind?: string | null
  min: number
}): boolean {
  if (!input.min || input.kind === "box") return false
  if (typeof input.price !== "number" || !Number.isFinite(input.price)) return false
  return input.price < input.min
}

export const singleMinimumMessage = (min: number) =>
  `Los productos de menos de $${min.toLocaleString(
    "es-AR"
  )} se compran dentro de una caja de regalo. Armá una caja para sumarlo.`

/**
 * Si hace falta una cuenta para pagar. Por defecto si: se explora y se arma el
 * carrito sin cuenta, pero se paga habiendo ingresado. REQUIRE_ACCOUNT_TO_BUY=false lo apaga.
 */
export function accountRequiredToBuy(env: Record<string, string | undefined> = process.env): boolean {
  return (env.REQUIRE_ACCOUNT_TO_BUY ?? "").trim().toLowerCase() !== "false"
}

/** Proveedor de pago de prueba de Medusa: confirma el pedido sin cobrar. */
export const TEST_PAYMENT_PROVIDER = "pp_system_default"

/** El pago de prueba solo existe fuera de produccion: en produccion un pedido siempre se cobra. */
export function testPaymentAllowed(env: Record<string, string | undefined> = process.env): boolean {
  return env.NODE_ENV !== "production"
}

export const TEST_PAYMENT_MESSAGE = "Ese medio de pago no está disponible. Elegí Mercado Pago."
