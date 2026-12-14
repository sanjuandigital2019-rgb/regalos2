import "server-only"

import { HttpTypes } from "@lib/store-types"
import { allCategories, allProducts } from "@server/store/catalog"

export const listCategories = async (_query?: Record<string, unknown>): Promise<HttpTypes.StoreProductCategory[]> => {
  return allCategories()
}

/** Categoria por su ruta (la ultima parte es el handle), con sus productos. */
export const getCategoryByHandle = async (categoryHandle: string[]) => {
  const handle = categoryHandle[categoryHandle.length - 1]
  const category = (await allCategories()).find((c) => c.handle === handle)
  if (!category) return undefined
  const products = (await allProducts()).filter((p) => p.categories?.some((c) => c.id === category.id))
  return { ...category, products }
}
