import "server-only"

import { unstable_cache } from "next/cache"

import type { HttpTypes } from "../../lib/store-types"
import { db } from "../db"
import { loadCategories, loadCollections, loadPublishedProducts } from "./catalog-db"

/**
 * Catalogo publicado, cacheado un minuto. El panel invalida la etiqueta
 * "catalogo" al guardar un producto, una foto o el stock, asi que los cambios
 * se ven enseguida. El stock se vuelve a mirar en vivo al agregar al carrito y
 * al pagar.
 */
export const CATALOG_TAG = "catalogo"

export const allProducts = unstable_cache(async () => loadPublishedProducts(db()), ["catalogo-productos"], {
  tags: [CATALOG_TAG],
  revalidate: 60,
})

export const allCategories = unstable_cache(async () => loadCategories(db()), ["catalogo-categorias"], {
  tags: [CATALOG_TAG],
  revalidate: 300,
})

export const allCollections = unstable_cache(async () => loadCollections(db()), ["catalogo-colecciones"], {
  tags: [CATALOG_TAG],
  revalidate: 300,
})

export async function productByHandle(handle: string): Promise<HttpTypes.StoreProduct | null> {
  return (await allProducts()).find((p) => p.handle === handle) ?? null
}

export type ProductQuery = {
  ids?: string[]
  categoryIds?: string[]
  collectionIds?: string[]
  limit?: number
  offset?: number
}

export async function queryProducts(q: ProductQuery = {}) {
  let list = await allProducts()
  if (q.ids) list = list.filter((p) => q.ids!.includes(p.id))
  if (q.categoryIds) list = list.filter((p) => p.categories?.some((c) => q.categoryIds!.includes(c.id)))
  if (q.collectionIds) list = list.filter((p) => p.collection_id && q.collectionIds!.includes(p.collection_id))
  const offset = q.offset ?? 0
  const limit = q.limit ?? 12
  return { products: list.slice(offset, offset + limit), count: list.length }
}
