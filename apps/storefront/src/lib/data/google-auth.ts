"use server"

import { revalidatePath } from "next/cache"
import { cookies } from "next/headers"

import { aiEnabled } from "@server/lib/llm"
import { accountRequiredToBuy, minSingleItemPrice } from "@server/lib/sale-rules"
import { signIn } from "@server/auth/current"
import {
  customerFromGoogle,
  exchangeGoogleCode,
  type GoogleFlow,
  googleCallbackUrl,
  googleEnabled,
  startGoogleFlow,
} from "@server/auth/google"
import { baseUrl } from "@server/checkout/mercadopago"
import { db } from "@server/db"
import { adoptCart } from "@server/store/cart"
import { getCartId } from "./cookies"

export type Features = {
  google_login: boolean
  ai: boolean
  /** Precio mínimo para comprar un producto suelto; 0 = sin mínimo */
  min_single_price?: number
  /** Para pagar hay que ingresar con una cuenta */
  account_required?: boolean
}

const secure = process.env.NODE_ENV === "production"
const RETURN_COOKIE = `${secure ? "__Host-" : ""}rg_volver`
const FLOW_COOKIE = `${secure ? "__Host-" : ""}rg_google`

/** Solo rutas internas de la tienda: nunca otro sitio. */
const safePath = (path: string | undefined | null) =>
  path && /^\/[a-z0-9/_-]*$/i.test(path) && !path.startsWith("//") ? path : null

const shortCookie = { httpOnly: true, sameSite: "lax" as const, secure, maxAge: 60 * 10, path: "/" }

/** A dónde volver después del ingreso con Google (por ejemplo, al pago). Se usa una sola vez. */
export async function takeGoogleReturnPath(): Promise<string | null> {
  const jar = await cookies()
  const path = safePath(jar.get(RETURN_COOKIE)?.value)
  jar.set(RETURN_COOKIE, "", { ...shortCookie, maxAge: 0 })
  return path
}

/** Qué opciones opcionales están activas (ingreso con Google, IA). */
export async function getFeatures(): Promise<Features> {
  return {
    google_login: googleEnabled(),
    ai: aiEnabled(),
    min_single_price: minSingleItemPrice(),
    account_required: accountRequiredToBuy(),
  }
}

/** Arma la dirección de Google y guarda state, verifier y nonce en una cookie corta. */
export async function startGoogleLogin(returnTo?: string): Promise<{ url: string } | { error: string }> {
  if (!googleEnabled()) {
    return { error: "El ingreso con Google no está disponible." }
  }
  const jar = await cookies()
  const path = safePath(returnTo)
  if (path) jar.set(RETURN_COOKIE, path, shortCookie)
  const { url, flow } = startGoogleFlow(googleCallbackUrl(baseUrl()))
  jar.set(FLOW_COOKIE, JSON.stringify(flow), shortCookie)
  return { url }
}

/** Si el ingreso empezó en este mismo navegador. */
export async function googleLoginStarted(): Promise<boolean> {
  return !!(await cookies()).get(FLOW_COOKIE)?.value
}

/**
 * Google vuelve con un código. Se comprueba el state, se canjea el código con
 * el verifier (PKCE) y se validan los datos firmados. Si es la primera vez se
 * crea la cuenta con el nombre y el email de Google.
 */
export async function finishGoogleLogin(query: Record<string, string>): Promise<{ ok: true } | { error: string }> {
  const jar = await cookies()
  const raw = jar.get(FLOW_COOKIE)?.value
  jar.set(FLOW_COOKIE, "", { ...shortCookie, maxAge: 0 })
  if (query.error) {
    return { error: "Cancelaste el ingreso con Google." }
  }
  let flow: GoogleFlow | null = null
  try {
    flow = raw ? (JSON.parse(raw) as GoogleFlow) : null
  } catch {
    flow = null
  }
  if (!flow || !query.code || !query.state || query.state !== flow.state) {
    return { error: "El ingreso con Google venció. Probá de nuevo." }
  }
  try {
    const claims = await exchangeGoogleCode(query.code, flow, googleCallbackUrl(baseUrl()))
    const customer = await customerFromGoogle(db(), claims)
    await signIn("customer", customer.id)
    await adoptCart(db(), await getCartId(), customer.id, customer.email)
    revalidatePath("/", "layout")
    return { ok: true }
  } catch (error) {
    console.error("Ingreso con Google fallido:", (error as Error).message)
    return { error: "No pudimos ingresar con Google. Probá de nuevo." }
  }
}
