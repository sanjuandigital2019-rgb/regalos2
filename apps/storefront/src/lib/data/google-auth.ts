"use server"

import { sdk } from "@lib/config"
import { revalidateTag } from "next/cache"
import { cookies } from "next/headers"
import { getCacheTag, setAuthToken } from "./cookies"
import { transferCart } from "./customer"

export type Features = {
  google_login: boolean
  ai: boolean
  /** Precio mínimo para comprar un producto suelto; 0 = sin mínimo */
  min_single_price?: number
  /** Para pagar hay que ingresar con una cuenta */
  account_required?: boolean
}

const RETURN_COOKIE = "_regalaria_after_google"

/** Solo rutas internas de la tienda: nunca otro sitio. */
const safePath = (path: string | undefined | null) =>
  path && /^\/[a-z0-9/_-]*$/i.test(path) && !path.startsWith("//") ? path : null

/** A dónde volver después del ingreso con Google (por ejemplo, al pago). Se usa una sola vez. */
export async function takeGoogleReturnPath(): Promise<string | null> {
  const jar = await cookies()
  const path = safePath(jar.get(RETURN_COOKIE)?.value)
  jar.delete(RETURN_COOKIE)
  return path
}

/** Qué opciones opcionales tiene activas el backend (ingreso con Google, IA). */
export async function getFeatures(): Promise<Features> {
  try {
    return await sdk.client.fetch<Features>("/store/features", { cache: "no-store" })
  } catch {
    return { google_login: false, ai: false, min_single_price: 0, account_required: false }
  }
}

/** Pide a Google la dirección a la que mandar al cliente para que elija su cuenta. */
export async function startGoogleLogin(returnTo?: string): Promise<{ url: string } | { error: string }> {
  try {
    const path = safePath(returnTo)
    if (path) {
      ;(await cookies()).set(RETURN_COOKIE, path, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: 60 * 15,
        path: "/",
      })
    }
    const result = await sdk.auth.login("customer", "google", {})
    if (typeof result === "object" && result !== null && "location" in result) {
      return { url: result.location as string }
    }
    return { error: "No pudimos iniciar el ingreso con Google." }
  } catch {
    return { error: "No pudimos iniciar el ingreso con Google." }
  }
}

type Claims = {
  actor_id?: string
  user_metadata?: { email?: string; given_name?: string; family_name?: string }
}

const decodeClaims = (token: string): Claims => {
  try {
    return JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"))
  } catch {
    return {}
  }
}

/**
 * Google vuelve a la tienda con un código. Se valida en el backend, y si es la primera
 * vez que entra esa persona se crea su cuenta con el nombre y el email de Google.
 */
export async function finishGoogleLogin(query: Record<string, string>): Promise<{ ok: true } | { error: string }> {
  try {
    const result = await sdk.auth.callback("customer", "google", query)
    if (typeof result !== "string") {
      return { error: "El ingreso con Google necesita pasos que la tienda no admite." }
    }
    let token = result
    const claims = decodeClaims(token)

    if (!claims.actor_id) {
      const meta = claims.user_metadata ?? {}
      if (!meta.email) {
        return { error: "Google no nos compartió tu email." }
      }
      await sdk.store.customer.create(
        { email: meta.email, first_name: meta.given_name, last_name: meta.family_name },
        {},
        { authorization: `Bearer ${token}` }
      )
      // El token anterior todavía no está atado a la cuenta nueva: se pide uno nuevo
      const refreshed = await sdk.auth.refresh({ authorization: `Bearer ${token}` })
      if (typeof refreshed !== "object" || !("token" in refreshed) || !refreshed.token) {
        return { error: "No pudimos terminar de crear tu cuenta." }
      }
      token = refreshed.token
    }

    await setAuthToken(token)
    revalidateTag(await getCacheTag("customers"))
    await transferCart().catch(() => {})
    return { ok: true }
  } catch {
    return { error: "No pudimos ingresar con Google. Probá de nuevo." }
  }
}
