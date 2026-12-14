"use server"

import { BoxQuote, BoxRequest, BoxSize, BuilderProduct } from "@lib/util/gift-box"
import { db } from "@server/db"
import { errorMessage } from "@server/http/errors"
import { loadBoxSizes, quoteBox } from "@server/store/gift-box"
import { allProducts } from "@server/store/catalog"
import { addGiftBoxToCart as addBox, deleteLineItem } from "./cart"

/** Tamaños de caja activos, con el precio de la caja fisica. */
export async function getBoxSizes(): Promise<BoxSize[]> {
  try {
    return await loadBoxSizes(db())
  } catch {
    return []
  }
}

/** Productos que se pueden poner en una caja: productos, extras y tarjetas. */
export async function getBuilderProducts(_countryCode: string): Promise<BuilderProduct[]> {
  const products: BuilderProduct[] = []
  for (const product of await allProducts()) {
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
      currency_code: "ars",
      available: variant.manage_inventory ? variant.inventory_quantity ?? 0 : Number.MAX_SAFE_INTEGER,
    })
  }
  return products.sort((a, b) => a.title.localeCompare(b.title, "es"))
}

/** Valida la caja y calcula el precio final en el servidor. */
export async function quoteGiftBox(body: BoxRequest): Promise<BoxQuote> {
  try {
    return (await quoteBox(db(), {
      size_code: String(body?.size_code ?? ""),
      lines: (body?.lines ?? [])
        .slice(0, 30)
        .map((l) => ({ variant_id: String(l.variant_id), quantity: Number(l.quantity) })),
      message: typeof body?.message === "string" ? body.message.slice(0, 1000) : null,
    })) as unknown as BoxQuote
  } catch (e) {
    throw new Error(errorMessage(e, "No pudimos calcular la caja."))
  }
}

export async function addGiftBoxToCart(countryCode: string, body: BoxRequest) {
  const { error } = await addBox({ countryCode, ...body, message: body.message ?? null })
  if (error) throw new Error(error)
}

/** Quita del carrito la caja entera: la caja fisica y todo lo que lleva adentro. */
export async function removeGiftBox(lineIds: string[]) {
  for (const lineId of (lineIds ?? []).slice(0, 60)) {
    await deleteLineItem(String(lineId)).catch(() => {})
  }
}
