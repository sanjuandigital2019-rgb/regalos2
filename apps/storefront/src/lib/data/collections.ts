import "server-only"

import { HttpTypes } from "@lib/store-types"
import { allCollections, allProducts } from "@server/store/catalog"

export const retrieveCollection = async (id: string) => (await allCollections()).find((c) => c.id === id) ?? null

export const listCollections = async (
  _queryParams: Record<string, string> = {}
): Promise<{ collections: HttpTypes.StoreCollection[]; count: number }> => {
  const collections = await allCollections()
  return { collections, count: collections.length }
}

export const getCollectionByHandle = async (handle: string): Promise<HttpTypes.StoreCollection | null> => {
  const collection = (await allCollections()).find((c) => c.handle === handle)
  if (!collection) return null
  return { ...collection, products: (await allProducts()).filter((p) => p.collection_id === collection.id) }
}
