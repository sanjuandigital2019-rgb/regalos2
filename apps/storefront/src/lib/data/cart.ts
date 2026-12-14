"use server"

import { revalidatePath } from "next/cache"

import type { HttpTypes } from "@lib/store-types"
import { currentCustomer } from "@server/auth/current"
import { db } from "@server/db"
import { errorMessage } from "@server/http/errors"
import { addBox, addLine, cartView, createCart, deleteLine, openCart, removeBox, updateLine } from "@server/store/cart"
import { getCartId, setCartId } from "./cookies"

/** El carrito del visitante, o null si no tiene. */
export async function retrieveCart(cartId?: string): Promise<HttpTypes.StoreCart | null> {
  const id = cartId || (await getCartId())
  if (!id) return null
  return cartView(db(), id)
}

/** El carrito abierto del visitante; si no tiene, lo crea. */
export async function getOrSetCart(_countryCode?: string) {
  const existing = await openCart(db(), await getCartId())
  if (existing) return existing
  const customer = await currentCustomer()
  const created = await createCart(db(), customer?.id ?? null)
  await setCartId(created.id)
  return created
}

const refresh = () => revalidatePath("/", "layout")

/** Agrega un producto suelto. Lanza el error con el mensaje para mostrar. */
export async function addToCart({ variantId, quantity }: { variantId: string; quantity: number; countryCode: string }) {
  const cart = await getOrSetCart()
  try {
    await addLine(db(), cart.id, variantId, quantity)
  } catch (e) {
    throw new Error(errorMessage(e, "No pudimos agregar el producto. Probá de nuevo."))
  }
  refresh()
}

export async function updateLineItem({ lineId, quantity }: { lineId: string; quantity: number }) {
  const cartId = await getCartId()
  if (!cartId) throw new Error("Tu carrito venció. Volvé a agregar los productos.")
  try {
    await updateLine(db(), cartId, lineId, quantity)
  } catch (e) {
    throw new Error(errorMessage(e, "No pudimos cambiar la cantidad."))
  }
  refresh()
}

export async function deleteLineItem(lineId: string) {
  const cartId = await getCartId()
  if (!cartId) return
  await deleteLine(db(), cartId, lineId)
  refresh()
}

/**
 * Agrega una caja armada (la Experiencia o el armador). El servidor vuelve a
 * validar precios, stock y largo del mensaje. Devuelve el error como dato.
 */
export async function addGiftBoxToCart(input: {
  countryCode: string
  size_code: string
  lines: { variant_id: string; quantity: number }[]
  message: string | null
  finish?: string | null
}): Promise<{ error: string | null }> {
  try {
    const cart = await getOrSetCart()
    await addBox(db(), cart.id, {
      size_code: String(input.size_code ?? ""),
      lines: (input.lines ?? [])
        .slice(0, 30)
        .map((l) => ({ variant_id: String(l.variant_id), quantity: Number(l.quantity) })),
      message: typeof input.message === "string" ? input.message.slice(0, 1000) : null,
      finish: input.finish ?? null,
    })
    refresh()
    return { error: null }
  } catch (e) {
    return { error: errorMessage(e, "No pudimos agregar la caja. Probá de nuevo.") }
  }
}

/** Saca del carrito la caja entera: la caja fisica y todo lo que lleva adentro. */
export async function removeGiftBoxById(boxId: string) {
  const cartId = await getCartId()
  if (!cartId) return
  await removeBox(db(), cartId, boxId)
  refresh()
}
