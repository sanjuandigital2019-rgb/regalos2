import type { HttpTypes } from "../../lib/store-types"

/**
 * Buscador del catalogo con el formato de respuesta de Algolia, que es el que
 * entienden los componentes de react-instantsearch de la tienda (filtros,
 * orden, paginas, rango de precio). El catalogo es chico (cientos de
 * productos), asi que se filtra en memoria sobre la lista cacheada.
 */
export type SearchDoc = {
  objectID: string
  id: string
  title: string
  description: string
  handle: string
  thumbnail: string | null
  created_at: string
  category: string[]
  labels: string[]
  option_values: string[]
  in_stock: boolean
  min_price_ars: number | null
  max_price_ars: number | null
  original_price_ars: number | null
  on_sale_ars: boolean
}

export function toSearchDoc(p: HttpTypes.StoreProduct): SearchDoc {
  const variants = p.variants ?? []
  const prices = variants
    .map((v) => v.calculated_price?.calculated_amount)
    .filter((n): n is number => typeof n === "number")
  const cheapest = variants
    .filter((v) => typeof v.calculated_price?.calculated_amount === "number")
    .sort((a, b) => a.calculated_price!.calculated_amount! - b.calculated_price!.calculated_amount!)[0]
  return {
    objectID: p.id,
    id: p.id,
    title: p.title,
    description: p.description ?? "",
    handle: p.handle,
    thumbnail: p.thumbnail ?? null,
    created_at: p.created_at ?? "",
    category: (p.categories ?? []).map((c) => c.name),
    labels: (p.tags ?? []).map((t) => t.value),
    option_values: Array.from(
      new Set((p.options ?? []).flatMap((o) => (o.values ?? []).map((v) => `${o.title}:${v.value}`)))
    ),
    in_stock: variants.some((v) => !v.manage_inventory || (v.inventory_quantity ?? 0) > 0),
    min_price_ars: prices.length ? Math.min(...prices) : null,
    max_price_ars: prices.length ? Math.max(...prices) : null,
    original_price_ars: cheapest?.calculated_price?.original_amount ?? null,
    on_sale_ars: variants.some((v) => v.calculated_price?.calculated_price?.price_list_type === "sale"),
  }
}

export type SearchRequest = {
  indexName: string
  params?: {
    query?: string
    page?: number
    hitsPerPage?: number
    facets?: string[] | string
    facetFilters?: (string | string[])[] | string
    numericFilters?: (string | string[])[] | string
    maxValuesPerFacet?: number
  }
}

const FACETS = [
  "category",
  "labels",
  "option_values",
  "in_stock",
  "on_sale_ars",
  "min_price_ars",
  "max_price_ars",
] as const
const SORTS = new Set(["created_at:desc", "min_price_ars:asc", "min_price_ars:desc", "title:asc", "title:desc"])

const fold = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()

const asArray = <T>(value: T | T[] | undefined): T[] =>
  value === undefined ? [] : Array.isArray(value) ? value : [value]

const docValue = (doc: SearchDoc, attribute: string): unknown => (doc as unknown as Record<string, unknown>)[attribute]

function matchesFacet(doc: SearchDoc, filter: string): boolean {
  const negated = filter.startsWith("-")
  const body = negated ? filter.slice(1) : filter
  const cut = body.indexOf(":")
  if (cut < 0) return true
  const attribute = body.slice(0, cut)
  const wanted = body.slice(cut + 1).replace(/^"|"$/g, "")
  if (!(FACETS as readonly string[]).includes(attribute)) return true
  const value = docValue(doc, attribute)
  const hit = Array.isArray(value) ? value.map(String).includes(wanted) : String(value) === wanted
  return negated ? !hit : hit
}

function matchesNumeric(doc: SearchDoc, filter: string): boolean {
  const m = filter.match(/^([a-z_]+)\s*(<=|>=|=|<|>)\s*(-?[\d.]+)$/)
  if (!m || !(FACETS as readonly string[]).includes(m[1])) return true
  const value = docValue(doc, m[1])
  if (typeof value !== "number") return false
  const n = Number(m[3])
  return m[2] === "<="
    ? value <= n
    : m[2] === ">="
    ? value >= n
    : m[2] === "<"
    ? value < n
    : m[2] === ">"
    ? value > n
    : value === n
}

/** Filtros de Algolia: el arreglo externo es Y; uno interno es O. */
function passes(doc: SearchDoc, filters: (string | string[])[], match: (d: SearchDoc, f: string) => boolean) {
  return filters.every((group) => asArray(group).some((f) => match(doc, f)))
}

function matchesQuery(doc: SearchDoc, query: string): boolean {
  const words = fold(query).split(/\s+/).filter(Boolean)
  if (!words.length) return true
  const text = fold([doc.title, doc.description, doc.option_values.join(" "), doc.category.join(" ")].join(" "))
  return words.every((w) => text.includes(w))
}

function parseParams(params: SearchRequest["params"]) {
  const parse = (v: unknown) => {
    if (typeof v !== "string") return v
    try {
      return JSON.parse(v)
    } catch {
      return [v]
    }
  }
  return {
    query: String(params?.query ?? "").slice(0, 200),
    page: Math.max(0, Math.floor(Number(params?.page ?? 0)) || 0),
    hitsPerPage: Math.min(100, Math.max(1, Math.floor(Number(params?.hitsPerPage ?? 12)) || 12)),
    facets: asArray(parse(params?.facets) as string[] | string | undefined).map(String),
    facetFilters: asArray(parse(params?.facetFilters) as (string | string[])[] | undefined),
    numericFilters: asArray(parse(params?.numericFilters) as (string | string[])[] | undefined),
  }
}

export function searchOne(docs: SearchDoc[], request: SearchRequest) {
  const p = parseParams(request.params)
  const sort = request.indexName.split("/sort/")[1]
  const textMatched = docs.filter((d) => matchesQuery(d, p.query))
  const hits = textMatched.filter(
    (d) => passes(d, p.facetFilters, matchesFacet) && passes(d, p.numericFilters, matchesNumeric)
  )

  if (sort && SORTS.has(sort)) {
    const [field, dir] = sort.split(":") as [keyof SearchDoc, "asc" | "desc"]
    const sign = dir === "asc" ? 1 : -1
    hits.sort((a, b) => {
      const x = a[field]
      const y = b[field]
      if (x === null || x === undefined) return 1
      if (y === null || y === undefined) return -1
      return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "es")) * sign
    })
  }

  // Cada faceta cuenta con los demas filtros aplicados, menos el suyo (asi se ven las otras opciones)
  const wantsAll = p.facets.includes("*")
  const facets: Record<string, Record<string, number>> = {}
  const facetsStats: Record<string, { min: number; max: number; avg: number; sum: number }> = {}
  for (const attribute of FACETS) {
    if (!wantsAll && !p.facets.includes(attribute)) continue
    const others = p.facetFilters.filter(
      (g) => !asArray(g).some((f) => f.replace(/^-/, "").startsWith(`${attribute}:`))
    )
    const base = textMatched.filter(
      (d) => passes(d, others, matchesFacet) && passes(d, p.numericFilters, matchesNumeric)
    )
    const counts: Record<string, number> = {}
    const numbers: number[] = []
    for (const d of base) {
      const value = docValue(d, attribute)
      for (const v of asArray(value as unknown)) {
        if (v === null || v === undefined) continue
        if (typeof v === "number") numbers.push(v)
        counts[String(v)] = (counts[String(v)] ?? 0) + 1
      }
    }
    facets[attribute] = counts
    if (numbers.length) {
      const sum = numbers.reduce((a, b) => a + b, 0)
      facetsStats[attribute] = { min: Math.min(...numbers), max: Math.max(...numbers), avg: sum / numbers.length, sum }
    }
  }

  const nbPages = Math.ceil(hits.length / p.hitsPerPage)
  return {
    index: request.indexName,
    hits: hits.slice(p.page * p.hitsPerPage, (p.page + 1) * p.hitsPerPage),
    nbHits: hits.length,
    page: p.page,
    nbPages,
    hitsPerPage: p.hitsPerPage,
    facets,
    facets_stats: facetsStats,
    exhaustiveNbHits: true,
    query: p.query,
    params: "",
    processingTimeMS: 0,
  }
}
