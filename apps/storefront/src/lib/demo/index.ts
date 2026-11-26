/**
 * Modo demo: la tienda se puede ver sin backend, con el catalogo de muestra.
 *
 * Se activa con NEXT_PUBLIC_DEMO_MODE=true o cuando no hay
 * NEXT_PUBLIC_MEDUSA_BACKEND_URL. Las lecturas (regiones, productos,
 * categorias, vocabulario de regalos) se responden aca; las escrituras
 * (carrito, cuenta, pagos) fallan con un mensaje claro.
 */
import catalog from "./catalogo-muestra.json"

export const DEMO_MODE =
  process.env.NEXT_PUBLIC_DEMO_MODE === "true" ||
  !process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL

export const DEMO_MESSAGE =
  "Esta es una vista de demostración: todavía no se puede comprar"

type CatalogItem = {
  title: string
  handle: string
  sku: string
  price: number
  category: string
  kind: "product" | "extra" | "card" | "box"
  tags: string[]
  description: string
  stock: Record<string, number>
}

const ITEMS = catalog as CatalogItem[]
const CREATED_AT = "2026-01-01T00:00:00.000Z"
const CURRENCY = "ars"

const slug = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")

export const DEMO_REGION = {
  id: "reg_demo_ar",
  name: "Argentina",
  currency_code: CURRENCY,
  automatic_taxes: true,
  metadata: null,
  created_at: CREATED_AT,
  updated_at: CREATED_AT,
  countries: [
    {
      id: "ar",
      iso_2: "ar",
      iso_3: "arg",
      num_code: "32",
      name: "ARGENTINA",
      display_name: "Argentina",
      region_id: "reg_demo_ar",
    },
  ],
}

const FEATURED_COLLECTION_ID = "pcol_demo_destacados"

const COLLECTIONS = [
  {
    id: FEATURED_COLLECTION_ID,
    title: "Los más elegidos",
    handle: "destacados",
    metadata: null,
    created_at: CREATED_AT,
    updated_at: CREATED_AT,
  },
]

const CATEGORY_NAMES = Array.from(
  new Set(ITEMS.filter((item) => item.kind !== "box").map((i) => i.category))
)

const categoryId = (name: string) => `pcat_demo_${slug(name)}`

const price = (amount: number) => ({
  id: `price_demo_${amount}`,
  calculated_amount: amount,
  original_amount: amount,
  currency_code: CURRENCY,
  calculated_price: { id: `price_demo_${amount}`, price_list_type: null },
  original_price: { id: `price_demo_${amount}`, price_list_type: null },
})

const PRODUCTS = ITEMS.map((item) => {
  const id = `prod_demo_${slug(item.handle)}`
  const stock = Object.values(item.stock ?? {}).reduce((a, b) => a + b, 0)
  const isFeatured = item.kind === "product"

  return {
    id,
    title: item.title,
    handle: item.handle,
    subtitle: null,
    description: item.description,
    is_giftcard: false,
    status: "published",
    // Ilustraciones de muestra en public/productos (las mismas que usa la carga inicial del backend)
    thumbnail: `/productos/${item.handle}.svg`,
    images: [{ id: `img_demo_${slug(item.handle)}`, url: `/productos/${item.handle}.svg`, rank: 0 }],
    options: [],
    collection_id: isFeatured ? FEATURED_COLLECTION_ID : null,
    collection: isFeatured ? COLLECTIONS[0] : null,
    type: null,
    categories: [{ id: categoryId(item.category), name: item.category }],
    tags: item.tags.map((value) => ({ id: `ptag_demo_${slug(value)}`, value })),
    metadata: { gift_kind: item.kind },
    created_at: CREATED_AT,
    updated_at: CREATED_AT,
    variants: [
      {
        id: `variant_demo_${slug(item.handle)}`,
        title: item.title,
        sku: item.sku,
        product_id: id,
        manage_inventory: true,
        allow_backorder: false,
        inventory_quantity: stock,
        options: [],
        images: [],
        calculated_price: price(item.price),
      },
    ],
  }
})

const CATEGORIES = CATEGORY_NAMES.map((name, rank) => ({
  id: categoryId(name),
  name,
  handle: slug(name),
  description: "",
  rank,
  parent_category_id: null,
  parent_category: null,
  category_children: [],
  metadata: null,
  created_at: CREATED_AT,
  updated_at: CREATED_AT,
  products: PRODUCTS.filter((p) => p.categories[0].id === categoryId(name)).map(
    (p) => ({ id: p.id, title: p.title, handle: p.handle })
  ),
}))

const BOX_SIZES = [
  { code: "S", handle: "caja-regalo-chica", name: "Chica", max_items: 2, max_extras: 2 },
  { code: "M", handle: "caja-regalo-mediana", name: "Mediana", max_items: 3, max_extras: 3 },
  { code: "L", handle: "caja-regalo-grande", name: "Grande", max_items: 5, max_extras: 4 },
].map((size) => {
  const product = PRODUCTS.find((p) => p.handle === size.handle)
  return {
    id: `gbs_demo_${size.code}`,
    code: size.code,
    name: size.name,
    description: null,
    max_items: size.max_items,
    max_extras: size.max_extras,
    max_message_length: 300,
    box_price: product?.variants[0].calculated_price.calculated_amount ?? 0,
    box_variant_id: product?.variants[0].id ?? "",
  }
})

const VOCABULARY = {
  groups: [
    {
      key: "intencion",
      label: "Intención",
      options: [
        { value: "sorprender", label: "Sorprender" },
        { value: "conmover", label: "Conmover" },
        { value: "alegrar", label: "Alegrar" },
        { value: "acompanar", label: "Acompañar" },
        { value: "agradecer", label: "Agradecer" },
        { value: "celebrar", label: "Celebrar" },
        { value: "consentir", label: "Consentir" },
      ],
    },
    {
      key: "ocasion",
      label: "Ocasión",
      options: [
        { value: "cumpleanos", label: "Cumpleaños" },
        { value: "aniversario", label: "Aniversario" },
        { value: "agradecimiento", label: "Agradecimiento" },
        { value: "nacimiento", label: "Nacimiento" },
        { value: "recuperacion", label: "Que te mejores" },
        { value: "graduacion", label: "Graduación" },
        { value: "casamiento", label: "Casamiento" },
        { value: "dia-de-la-madre", label: "Día de la Madre" },
        { value: "dia-del-padre", label: "Día del Padre" },
        { value: "san-valentin", label: "San Valentín" },
        { value: "navidad", label: "Navidad y fiestas" },
        { value: "sin-motivo", label: "Porque sí" },
      ],
    },
    {
      key: "para",
      label: "Para quién",
      options: [
        { value: "pareja", label: "Pareja" },
        { value: "madre", label: "Mamá" },
        { value: "padre", label: "Papá" },
        { value: "amigos", label: "Amigos" },
        { value: "companeros", label: "Compañeros de trabajo" },
        { value: "ninos", label: "Niños" },
        { value: "adultos", label: "Adultos" },
        { value: "todos", label: "Para todos" },
      ],
    },
    {
      key: "genero",
      label: "Género",
      options: [
        { value: "femenino", label: "Femenino" },
        { value: "masculino", label: "Masculino" },
        { value: "sin-genero", label: "Sin distinción" },
      ],
    },
    {
      key: "gusto",
      label: "Intereses",
      options: [
        { value: "dulce", label: "Dulce" },
        { value: "vinos", label: "Vinos y bebidas" },
        { value: "cafe", label: "Café y té" },
        { value: "plantas", label: "Plantas" },
        { value: "bienestar", label: "Bienestar" },
        { value: "cocina", label: "Cocina" },
        { value: "lectura", label: "Lectura" },
        { value: "deco", label: "Deco" },
      ],
    },
    {
      key: "edad",
      label: "Edad",
      options: [
        { value: "0-2", label: "0 a 2 años" },
        { value: "3-5", label: "3 a 5 años" },
        { value: "6-12", label: "6 a 12 años" },
        { value: "13-17", label: "13 a 17 años" },
        { value: "18-25", label: "18 a 25 años" },
        { value: "26-40", label: "26 a 40 años" },
        { value: "41-59", label: "41 a 59 años" },
        { value: "60+", label: "60 años o más" },
      ],
    },
  ],
  kinds: [
    { value: "product", label: "Producto", description: "Va dentro de las cajas y se vende suelto" },
    { value: "extra", label: "Extra", description: "Globo, envoltorio especial: se suma a la caja" },
    { value: "card", label: "Tarjeta", description: "Lleva el mensaje del regalo" },
    { value: "box", label: "Caja", description: "La caja física del regalo" },
  ],
}

const WINDOWS = [
  { id: "dw_demo_1", label: "Mañana (10 a 13 h)", starts_at: "10:00", ends_at: "13:00" },
  { id: "dw_demo_2", label: "Tarde (14 a 17 h)", starts_at: "14:00", ends_at: "17:00" },
  { id: "dw_demo_3", label: "Noche (18 a 21 h)", starts_at: "18:00", ends_at: "21:00" },
]

type Query = Record<string, unknown>

const asList = (value: unknown): string[] =>
  value == null ? [] : (Array.isArray(value) ? value : [value]).map(String)

const page = <T>(items: T[], query: Query) => {
  const limit = Number(query.limit ?? 100)
  const offset = Number(query.offset ?? 0)
  return { items: items.slice(offset, offset + limit), count: items.length, limit, offset }
}

function filterProducts(query: Query) {
  const ids = asList(query.id)
  const handles = asList(query.handle)
  const collections = asList(query.collection_id)
  const categories = asList(query.category_id)
  const text = typeof query.q === "string" ? query.q.toLowerCase() : ""

  return PRODUCTS.filter(
    (p) =>
      (!ids.length || ids.includes(p.id)) &&
      (!handles.length || handles.includes(p.handle)) &&
      (!collections.length || collections.includes(p.collection_id ?? "")) &&
      (!categories.length || categories.includes(p.categories[0].id)) &&
      (!text || p.title.toLowerCase().includes(text))
  )
}

// Documentos con la misma forma que el indice de busqueda del backend (src/search/product.ts)
const SEARCH_DOCUMENTS = PRODUCTS.filter((p) => p.metadata.gift_kind === "product").map(
  (p) => {
    const amount = p.variants[0].calculated_price.calculated_amount
    return {
      id: p.id,
      title: p.title,
      description: p.description,
      handle: p.handle,
      thumbnail: p.thumbnail,
      created_at: p.created_at,
      category: p.categories.map((c) => c.name),
      labels: p.tags.map((t) => t.value),
      option_values: [] as string[],
      in_stock: p.variants.some((v) => (v.inventory_quantity ?? 0) > 0),
      [`min_price_${CURRENCY}`]: amount,
      [`max_price_${CURRENCY}`]: amount,
      [`original_price_${CURRENCY}`]: amount,
      [`on_sale_${CURRENCY}`]: false,
    } as Record<string, unknown>
  }
)

const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()

/** Evalua los filtros que arma el adaptador de InstantSearch ($and, $or, $in, rangos y texto). */
function matches(doc: Record<string, unknown>, filter: unknown): boolean {
  if (!filter || typeof filter !== "object") return true
  return Object.entries(filter as Record<string, unknown>).every(([key, cond]) => {
    if (key === "$and") return (cond as unknown[]).every((f) => matches(doc, f))
    if (key === "$or") return (cond as unknown[]).some((f) => matches(doc, f))
    if (key === "$not") return !matches(doc, cond)
    if (key === "q") {
      const text = normalize(String(cond))
      return normalize(`${doc.title} ${doc.description}`).includes(text)
    }
    if (key.startsWith("$")) return true

    const raw = doc[key]
    const values = Array.isArray(raw) ? raw : [raw]
    if (cond === null || typeof cond !== "object" || Array.isArray(cond)) {
      const wanted = Array.isArray(cond) ? cond : [cond]
      return wanted.some((w) => values.includes(w))
    }
    return Object.entries(cond as Record<string, unknown>).every(([op, arg]) => {
      const num = typeof raw === "number" ? raw : NaN
      switch (op) {
        case "$eq":
          return values.includes(arg)
        case "$ne":
          return !values.includes(arg)
        case "$in":
          return (arg as unknown[]).some((a) => values.includes(a))
        case "$nin":
          return !(arg as unknown[]).some((a) => values.includes(a))
        case "$gt":
          return num > Number(arg)
        case "$gte":
          return num >= Number(arg)
        case "$lt":
          return num < Number(arg)
        case "$lte":
          return num <= Number(arg)
        default:
          return true
      }
    })
  })
}

type SearchQuery = {
  filters?: unknown
  search_options?: { facets?: { field: string; type: string }[] }
  pagination?: { take?: number; skip?: number }
}

function facetsFor(docs: Record<string, unknown>[], requested: { field: string; type: string }[] | undefined) {
  const facets: Record<string, unknown> = {}
  for (const { field, type } of requested ?? []) {
    if (type === "stats") {
      const nums = docs.map((d) => d[field]).filter((v): v is number => typeof v === "number")
      if (nums.length) facets[field] = { type: "stats", min: Math.min(...nums), max: Math.max(...nums) }
      continue
    }
    const counts = new Map<string, number>()
    for (const doc of docs) {
      const raw = doc[field]
      for (const value of Array.isArray(raw) ? raw : [raw]) {
        if (value == null) continue
        counts.set(String(value), (counts.get(String(value)) ?? 0) + 1)
      }
    }
    facets[field] = {
      type: "value",
      values: Array.from(counts, ([value, count]) => ({ value, count })),
    }
  }
  return facets
}

function searchResults(body: unknown) {
  const queries = ((body as { queries?: SearchQuery[] })?.queries ?? [body]) as SearchQuery[]

  return {
    results: queries.map((q) => {
      const found = SEARCH_DOCUMENTS.filter((doc) => matches(doc, q?.filters))
      const take = q?.pagination?.take ?? found.length
      const skip = q?.pagination?.skip ?? 0
      return {
        hits: found.slice(skip, skip + take).map((document) => ({ id: document.id, document })),
        facets: facetsFor(found, q?.search_options?.facets),
        metadata: { count: found.length, skip, take },
      }
    }),
  }
}

type BoxBody = {
  size_code?: string
  lines?: { variant_id: string; quantity: number }[]
}

/** Version simple de la cotizacion de cajas del backend: precio y limites del tamano. */
function quoteBox(body: BoxBody) {
  const size = BOX_SIZES.find((s) => s.code === body?.size_code) ?? BOX_SIZES[0]
  const totals = {
    items_count: 0,
    extras_count: 0,
    box_amount: size.box_price,
    products_amount: 0,
    extras_amount: 0,
    card_amount: 0,
    total: 0,
  }

  for (const line of body?.lines ?? []) {
    const product = PRODUCTS.find((p) => p.variants[0].id === line.variant_id)
    if (!product || line.quantity <= 0) continue
    const amount = product.variants[0].calculated_price.calculated_amount * line.quantity
    if (product.metadata.gift_kind === "extra") {
      totals.extras_count += line.quantity
      totals.extras_amount += amount
    } else if (product.metadata.gift_kind === "card") {
      totals.card_amount += amount
    } else {
      totals.items_count += line.quantity
      totals.products_amount += amount
    }
  }
  totals.total =
    totals.box_amount + totals.products_amount + totals.extras_amount + totals.card_amount

  const issues: { code: string; message: string }[] = []
  if (!totals.items_count) {
    issues.push({ code: "empty", message: "Sumá al menos un producto a la caja." })
  }
  if (totals.items_count > size.max_items) {
    issues.push({
      code: "too_many_items",
      message: `La caja ${size.name.toLowerCase()} lleva hasta ${size.max_items} productos.`,
    })
  }
  if (totals.extras_count > size.max_extras) {
    issues.push({
      code: "too_many_extras",
      message: `La caja ${size.name.toLowerCase()} lleva hasta ${size.max_extras} extras.`,
    })
  }

  return { valid: issues.length === 0, issues, currency_code: CURRENCY, totals }
}

/** Error con la forma que espera medusaError, para que el mensaje llegue a la pantalla. */
function demoError(path: string, status = 503) {
  return Object.assign(new Error(DEMO_MESSAGE), {
    status,
    response: { data: { message: DEMO_MESSAGE }, status, headers: {} },
    config: { url: path, baseURL: "http://demo.local" },
  })
}

/** Responde una llamada al backend con datos de muestra. */
export async function demoFetch<T>(
  input: unknown,
  init?: { method?: string; query?: Query; body?: unknown }
): Promise<T> {
  const url = new URL(String(input), "http://demo.local")
  const path = url.pathname.replace(/\/$/, "")
  const method = (init?.method ?? "GET").toUpperCase()
  const query: Query = { ...Object.fromEntries(url.searchParams), ...(init?.query ?? {}) }

  const respond = (data: unknown) => data as T

  if (method === "POST" && path === "/store/search") {
    return respond(searchResults(init?.body))
  }
  if (method === "POST" && path === "/store/gifting/chat") {
    // En la demo no se llama a ninguna IA: se responde con un texto de ejemplo
    const turns = ((init?.body ?? {}) as { messages?: { role: string; content: string }[] }).messages ?? []
    const last = (turns[turns.length - 1]?.content ?? "").toLowerCase()
    const pick = (handle: string) => PRODUCTS.find((p) => p.handle === handle)
    const cards = ["vela-aromatica-vainilla", "chocolate-premium"].flatMap((h) => {
      const p = pick(h)
      return p ? [{ handle: p.handle, title: p.title, price: p.variants[0].calculated_price.calculated_amount }] : []
    })
    return respond(
      /mam|madre|cumple|regalo/.test(last)
        ? { reply: "Esto es una demostración, pero en la tienda real te sugeriría algo según lo que me cuentes. Por ejemplo, estos dos suelen gustar.", products: cards }
        : { reply: "Esto es una demostración: con la IA conectada te respondo cualquier duda de la tienda. Probá contándome para quién es el regalo.", products: [] }
    )
  }
  if (method === "POST" && path === "/store/gifting/advice") {
    // En la demo no se llama a ninguna IA: se recomiendan los primeros con una razón de ejemplo
    const { candidates } = (init?.body ?? {}) as { candidates?: { handle: string }[] }
    const reasons = [
      "Un detalle que se disfruta enseguida y combina con lo que contaste.",
      "Es un regalo que acompaña y se queda en casa mucho tiempo.",
      "Lindo para sorprender sin pasarte del presupuesto.",
    ]
    return respond({
      picks: (candidates ?? []).slice(0, 3).map((c, i) => ({ handle: c.handle, reason: reasons[i] })),
    })
  }
  if (method === "POST" && path === "/store/gifting/dedication") {
    // En la demo no se llama a ninguna IA: se devuelve un mensaje de ejemplo según el tono
    const { tone, max_length, draft } = (init?.body ?? {}) as { tone?: string; max_length?: number; draft?: string | null }
    if (draft) {
      // Mejora de ejemplo: mayúscula inicial y punto final
      const fixed = draft.trim().replace(/^./, (c) => c.toUpperCase()).replace(/([^.!?])$/, "$1.")
      return respond({ message: `${fixed} Con todo mi cariño.`.slice(0, max_length ?? 300) })
    }
    const samples: Record<string, string> = {
      carinoso: "Gracias por estar siempre. Este regalo es chiquito comparado con todo lo que significás para mí. Te quiero mucho.",
      divertido: "Otro año más y seguís igual de genial. Dicen que la edad es solo un número; acá va el regalo para festejar el tuyo.",
      emotivo: "Hay personas que hacen todo más lindo con solo estar. Vos sos una de ellas. Gracias por tanto, de corazón.",
      formal: "Con agradecimiento por su confianza y su trabajo compartido. Esperamos que disfrute este obsequio.",
    }
    const text = samples[tone ?? "carinoso"] ?? samples.carinoso
    return respond({ message: text.slice(0, max_length ?? 300) })
  }
  if (method === "POST" && path === "/store/gifting/box/quote") {
    return respond({ quote: quoteBox(init?.body as BoxBody) })
  }

  if (method !== "GET") {
    throw demoError(path)
  }

  if (path === "/store/regions") {
    return respond({ regions: [DEMO_REGION], count: 1 })
  }
  if (path.startsWith("/store/regions/")) {
    return respond({ region: DEMO_REGION })
  }

  if (path === "/store/products") {
    const { items, count, limit, offset } = page(filterProducts(query), query)
    return respond({ products: items, count, limit, offset })
  }
  if (path.startsWith("/store/products/")) {
    const product = PRODUCTS.find((p) => p.id === path.split("/").pop())
    if (!product) throw demoError(path, 404)
    return respond({ product })
  }

  if (path === "/store/collections") {
    const handles = asList(query.handle)
    const collections = COLLECTIONS.filter(
      (c) => !handles.length || handles.includes(c.handle)
    ).map((c) => ({
      ...c,
      products: PRODUCTS.filter((p) => p.collection_id === c.id),
    }))
    return respond({ collections, count: collections.length, limit: 100, offset: 0 })
  }
  if (path.startsWith("/store/collections/")) {
    const collection = COLLECTIONS.find((c) => c.id === path.split("/").pop())
    if (!collection) throw demoError(path, 404)
    return respond({ collection })
  }

  if (path === "/store/product-categories") {
    const handles = asList(query.handle)
    const product_categories = CATEGORIES.filter(
      (c) => !handles.length || handles.includes(c.handle)
    )
    return respond({ product_categories, count: product_categories.length })
  }

  if (path === "/store/product-options") {
    return respond({ product_options: [], count: 0 })
  }
  if (path.startsWith("/store/gifts/")) {
    // Regalo de ejemplo para ver la pagina del QR sin backend: /ar/regalo/demo
    if (path.split("/").pop() !== "demo") throw demoError(path, 404)
    return respond({
      gift: {
        message: "Feliz cumple, mamá. Gracias por cuidarnos siempre. Te quiero mucho.",
        box: { title: "Caja de regalo mediana" },
        items: PRODUCTS.filter((p) =>
          ["chocolate-premium", "vela-aromatica-vainilla", "taza-ceramica"].includes(p.handle)
        ).map((p) => ({
          title: p.title,
          quantity: 1,
          thumbnail: p.thumbnail,
          handle: p.handle,
        })),
      },
    })
  }
  if (path === "/store/features") {
    return respond({ google_login: false, ai: true, min_single_price: 10000, account_required: true })
  }
  if (path === "/store/gifting/dedication") {
    return respond({ enabled: true })
  }
  if (path === "/store/gifting/vocabulary") {
    return respond(VOCABULARY)
  }
  if (path === "/store/gifting/box-sizes") {
    return respond({ box_sizes: BOX_SIZES })
  }
  if (path === "/store/delivery/windows") {
    return respond({ windows: WINDOWS })
  }

  // Carrito, cuenta, pedidos, idiomas y el resto: no hay backend.
  throw demoError(path, 404)
}
