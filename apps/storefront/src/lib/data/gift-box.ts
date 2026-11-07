"use server"

import { sdk } from "@lib/config"
import medusaError from "@lib/util/medusa-error"
import { revalidateTag } from "next/cache"
import { getAuthHeaders, getCacheTag } from "./cookies"
import { getOrSetCart } from "./cart"
import { BoxQuote, BoxRequest, BoxSize, BuilderProduct } from "@lib/util/gift-box"
import { deleteLineItem } from "./cart"
import { listProducts } from "./products"

/** Tamaños de caja activos, con el precio de la caja fisica. */
export async function getBoxSizes(): Promise<BoxSize[]> {
  try {
    const { box_sizes } = await sdk.client.fetch<{ box_sizes: BoxSize[] }>("/store/gifting/box-sizes", {
      cache: "no-store",
    })
    return box_sizes
  } catch {
    return []
  }
}

/** Productos que se pueden poner en una caja: productos, extras y tarjetas. */
export async function getBuilderProducts(countryCode: string): Promise<BuilderProduct[]> {
  const { response } = await listProducts({ countryCode, queryParams: { limit: 100 } })
  const products: BuilderProduct[] = []
  for (const product of response.products) {
    const kind = product.metadata?.gift_kind
    const variant = product.variants?.[0]
    const price = variant?.calculated_price?.calculated_amount
    if ((kind !== "product" && kind !== "extra" && kind !== "card") || !variant || price == null) {
      continue
    }
    products.push({
      variant_id: variant.id,
      title: product.title,
      thumbnail: product.thumbnail ?? null,
      kind,
      price,
      currency_code: variant.calculated_price?.currency_code ?? "ars",
      available: variant.manage_inventory ? (variant.inventory_quantity ?? 0) : Number.MAX_SAFE_INTEGER,
    })
  }
  return products.sort((a, b) => a.title.localeCompare(b.title, "es"))
}

/** Valida la caja y calcula el precio final en el servidor. */
export async function quoteGiftBox(body: BoxRequest): Promise<BoxQuote> {
  return sdk.client
    .fetch<{ quote: BoxQuote }>("/store/gifting/box/quote", { method: "POST", body, cache: "no-store" })
    .then(({ quote }) => quote)
    .catch(medusaError)
}

export async function addGiftBoxToCart(countryCode: string, body: BoxRequest) {
  const cart = await getOrSetCart(countryCode)
  if (!cart) {
    throw new Error("No se pudo crear el carrito.")
  }
  await sdk.client
    .fetch(`/store/carts/${cart.id}/gift-box`, {
      method: "POST",
      body,
      headers: { ...(await getAuthHeaders()) },
    })
    .then(async () => {
      revalidateTag(await getCacheTag("carts"))
      revalidateTag(await getCacheTag("fulfillment"))
    })
    .catch(medusaError)
}

/** Quita del carrito la caja entera: la caja fisica y todo lo que lleva adentro. */
export async function removeGiftBox(lineIds: string[]) {
  for (const lineId of lineIds) {
    await deleteLineItem(lineId)
  }
}
