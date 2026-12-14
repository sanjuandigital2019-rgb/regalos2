import { HttpTypes } from "@lib/store-types"

import { getProductPrice } from "@lib/util/get-product-price"

export type GiftAnswers = {
  para?: string
  ocasion?: string
  intencion?: string
  genero?: string
  gustos: string[]
  presupuesto?: number
}

export type Suggestion = { product: HttpTypes.StoreProduct; score: number; price: number }

const tagValues = (product: HttpTypes.StoreProduct) =>
  new Set((product.tags ?? []).map((tag) => tag.value))

export const priceOf = (product: HttpTypes.StoreProduct) =>
  getProductPrice({ product }).cheapestPrice?.calculated_price_number ?? null

/** Solo los productos que se regalan solos: sin cajas, extras ni tarjetas */
export const isGiftable = (product: HttpTypes.StoreProduct) =>
  ((product.metadata?.gift_kind as string | undefined) ?? "product") === "product"

export const inStock = (product: HttpTypes.StoreProduct) =>
  (product.variants ?? []).some(
    (variant) => !variant.manage_inventory || (variant.inventory_quantity ?? 0) > 0
  )

/**
 * Ordena por cantidad de coincidencias con lo que se respondio (para quien,
 * ocasion y gustos). Un producto "para todos" cuenta como coincidencia de
 * destinatario. Deja afuera lo que supera el presupuesto o no tiene stock.
 */
export function recommendGifts(
  products: HttpTypes.StoreProduct[],
  answers: GiftAnswers
): Suggestion[] {
  const suggestions: Suggestion[] = []

  for (const product of products) {
    const price = priceOf(product)
    if (price === null || !isGiftable(product) || !inStock(product)) continue
    if (answers.presupuesto && price > answers.presupuesto) continue

    const tags = tagValues(product)
    let score = 0
    if (answers.para && (tags.has(`para:${answers.para}`) || tags.has("para:todos"))) score += 2
    if (answers.ocasion && tags.has(`ocasion:${answers.ocasion}`)) score += 3
    if (answers.intencion && tags.has(`intencion:${answers.intencion}`)) score += 3
    if (answers.genero && (tags.has(`genero:${answers.genero}`) || tags.has("genero:sin-genero"))) score += 1
    for (const gusto of answers.gustos) {
      if (tags.has(`gusto:${gusto}`)) score += 2
    }

    suggestions.push({ product, score, price })
  }

  return suggestions.sort((a, b) => b.score - a.score || a.price - b.price)
}
