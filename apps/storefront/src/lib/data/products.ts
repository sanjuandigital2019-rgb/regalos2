import "server-only"

import { HttpTypes } from "@lib/store-types"
import { OptionValueIds } from "@lib/util/product-option-filters"
import { sortProducts } from "@lib/util/sort-products"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import { allProducts } from "@server/store/catalog"

type ProductListQueryParams = HttpTypes.StoreProductListParams & {
  option_value_id?: string | string[]
  is_giftcard?: boolean
  region_id?: string
}

const asList = (v: string | string[] | undefined) => (v === undefined ? undefined : Array.isArray(v) ? v : [v])

/** Filtra el catalogo publicado (cacheado) como lo pedia la tienda. */
function filterProducts(products: HttpTypes.StoreProduct[], q: ProductListQueryParams = {}) {
  const ids = asList(q.id)
  const categories = asList(q.category_id)
  const collections = asList(q.collection_id)
  const tags = asList(q.tag_id)
  const optionValues = asList(q.option_value_id)
  return products.filter(
    (p) =>
      (!ids || ids.includes(p.id)) &&
      (!q.handle || p.handle === q.handle) &&
      (!categories || p.categories?.some((c) => categories.includes(c.id))) &&
      (!collections || (p.collection_id && collections.includes(p.collection_id))) &&
      (!tags || p.tags?.some((t) => tags.includes(t.id))) &&
      (!optionValues || p.options?.some((o) => o.values?.some((v) => optionValues.includes(v.id))))
  )
}

export const listProducts = async ({
  pageParam = 1,
  queryParams,
}: {
  pageParam?: number
  queryParams?: ProductListQueryParams
  countryCode?: string
  regionId?: string
}): Promise<{
  response: { products: HttpTypes.StoreProduct[]; count: number }
  nextPage: number | null
  queryParams?: ProductListQueryParams
}> => {
  const limit = Math.min(queryParams?.limit || 12, 200)
  const page = Math.max(pageParam, 1)
  const offset = (page - 1) * limit
  const list = filterProducts(await allProducts(), queryParams)
  return {
    response: { products: list.slice(offset, offset + limit), count: list.length },
    nextPage: list.length > offset + limit ? page + 1 : null,
    queryParams,
  }
}

/** Productos filtrados, ordenados y paginados. */
export const listProductsWithSort = async ({
  page = 1,
  queryParams,
  sortBy = "created_at",
  optionValueIds,
}: {
  page?: number
  queryParams?: ProductListQueryParams
  sortBy?: SortOptions
  countryCode: string
  optionValueIds?: OptionValueIds
}): Promise<{
  response: { products: HttpTypes.StoreProduct[]; count: number }
  nextPage: number | null
  queryParams?: ProductListQueryParams
}> => {
  const limit = queryParams?.limit || 12
  const optionFilters = Array.from(new Set((optionValueIds || []).filter(Boolean)))
  const list = filterProducts(await allProducts(), {
    ...queryParams,
    ...(optionFilters.length ? { option_value_id: optionFilters } : {}),
  })
  const sorted = sortProducts(list, sortBy)
  const start = (Math.max(page, 1) - 1) * limit
  return {
    response: { products: sorted.slice(start, start + limit), count: list.length },
    nextPage: list.length > start + limit ? start + limit : null,
    queryParams,
  }
}
