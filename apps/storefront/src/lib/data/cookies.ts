import "server-only"

import { cookies as nextCookies } from "next/headers"

const secure = process.env.NODE_ENV === "production"
const CART_COOKIE = `${secure ? "__Host-" : ""}rg_carrito`

export const getCartId = async () => (await nextCookies()).get(CART_COOKIE)?.value

// sameSite "lax": el carrito sobrevive a la vuelta desde Mercado Pago (una navegacion de otro sitio)
export const setCartId = async (cartId: string) => {
  ;(await nextCookies()).set(CART_COOKIE, cartId, {
    maxAge: 60 * 60 * 24 * 14,
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
  })
}

export const removeCartId = async () => {
  ;(await nextCookies()).set(CART_COOKIE, "", { maxAge: 0, httpOnly: true, sameSite: "lax", secure, path: "/" })
}
