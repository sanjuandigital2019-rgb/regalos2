/**
 * Catálogo de la experiencia: regalos sueltos, combos armados por público y las cajas.
 * Los datos salen de la base (src/lib/data/experience.ts): productos con sus datos 3D,
 * combos y tamaños de caja, con precios y stock reales. La página los trae en el servidor
 * y CatalogProvider los registra acá, así los usan también la escena 3D y las funciones
 * sueltas (giftByHandle, comboById). Es información pública, igual para todos.
 */

export type Audience = "ninos" | "adultos" | "mujer" | "hombre" | "para-vos"

/** Forma con la que el regalo se dibuja en 3D dentro de la caja */
export type GiftShape =
  | "bottle"
  | "flask"
  | "mug"
  | "candle"
  | "bar"
  | "plant"
  | "stack"
  | "bear"
  | "parcel"
  | "tin"
  | "mate"
  | "book"
  | "board"
  | "soaps"
  | "jar"
  | "bag"

export type Gift = {
  handle: string
  title: string
  short: string
  price: number
  /** Lugar que ocupa en la caja: 1 normal, 2 grande */
  size: 1 | 2
  audience: Audience[]
  shape: GiftShape
  /** Color principal del regalo en 3D */
  color: string
  /** Color secundario (etiqueta, tapa, detalle) */
  detail: string
  /** Usar la foto de portada en el dibujo 3D */
  photo?: boolean
  /** Variante que se agrega al carrito */
  variant_id: string
  thumbnail: string | null
  /** Unidades disponibles (sumando los locales) */
  available: number
}

/** Regalos del catálogo real (se completa con registerCatalog) */
export const GIFTS: Gift[] = []

export const giftByHandle = (handle: string) => GIFTS.find((g) => g.handle === handle)
export const giftImage = (handle: string) => giftByHandle(handle)?.thumbnail ?? `/productos/${handle}.svg`

export type AudienceInfo = {
  id: Audience
  name: string
  title: string
  tagline: string
  /** Fondo del banner y de la tarjeta */
  from: string
  to: string
  ink: string
  accent: string
}

export const AUDIENCES: AudienceInfo[] = [
  { id: "ninos", name: "Niños", title: "Para que se le iluminen los ojos", tagline: "Juego, color y algo dulce, en una caja que da ganas de abrir.", from: "#ffd75e", to: "#ff9f6b", ink: "#3a0a2f", accent: "#4e023f" },
  { id: "mujer", name: "Mujer", title: "Un momento solo para ella", tagline: "Aromas, flores y detalles que se quedan en la memoria.", from: "#6d0a58", to: "#b3477f", ink: "#fbf1e4", accent: "#fec203" },
  { id: "hombre", name: "Hombre", title: "Lo clásico, pero bien hecho", tagline: "Mate, café y cuero: regalos con carácter.", from: "#1f1220", to: "#4b2a3f", ink: "#f5e6d2", accent: "#fec203" },
  { id: "adultos", name: "Adultos", title: "Para brindar juntos", tagline: "Un buen vino y una picada para la sobremesa.", from: "#3a0420", to: "#7c1d3a", ink: "#fbf1e4", accent: "#fec203" },
  { id: "para-vos", name: "Para vos", title: "Porque también te lo merecés", tagline: "Regalarse algo no es capricho: es cuidarse.", from: "#f5e6d2", to: "#f0cfa0", ink: "#2b0a24", accent: "#4e023f" },
]

export const audienceById = (id: Audience) => AUDIENCES.find((a) => a.id === id)!

export type Combo = {
  id: string
  name: string
  audience: Audience
  description: string
  items: string[]
  box: BoxCode
  finish: FinishId
  ribbon: RibbonId
  /** Etiqueta chiquita en la tarjeta */
  badge?: string
}

/** Combos activos que hoy se pueden armar (se completa con registerCatalog) */
export const COMBOS: Combo[] = []

export const comboById = (id: string) => COMBOS.find((c) => c.id === id)

export type BoxCode = "S" | "M" | "L"

/**
 * Las cajas que se dibujan en 3D. El precio sale del producto "caja" de cada tamaño en
 * el panel (si los dueños lo dejan en 0, la caja va incluida y no se muestra aparte).
 */
/** Largo máximo del mensaje de cada caja (lo define el admin en Tamaños de caja) */
const MESSAGE_LIMITS = new Map<BoxCode, number>()

/** Lo que entra en la dedicatoria, dejando lugar para "Para …" y "— …" que se suman en la tarjeta */
export const letterLimit = (box: BoxCode, to: string, from: string) =>
  Math.max(0, (MESSAGE_LIMITS.get(box) ?? 300) - (to.trim() ? to.trim().length + 7 : 0) - (from.trim() ? from.trim().length + 3 : 0))

export const BOXES: { code: BoxCode; name: string; slots: number; capacity: number; price: number; size: readonly [number, number, number] }[] = [
  { code: "S", name: "Chica", slots: 2, capacity: 2, price: 0, size: [1.7, 0.78, 1.25] },
  { code: "M", name: "Mediana", slots: 3, capacity: 3, price: 0, size: [2.35, 0.86, 1.4] },
  { code: "L", name: "Grande", slots: 5, capacity: 5, price: 0, size: [2.6, 0.92, 2.05] },
]
export const boxByCode = (code: BoxCode) => BOXES.find((b) => b.code === code)!

export const FINISHES = [
  { id: "ciruela", name: "Ciruela", color: "#4e023f", inner: "#f5e6d2", foil: "#fec203" },
  { id: "marfil", name: "Marfil", color: "#efe2cd", inner: "#4e023f", foil: "#b8860b" },
] as const
export type FinishId = (typeof FINISHES)[number]["id"]
export const finishById = (id: FinishId) => FINISHES.find((f) => f.id === id)!

export const RIBBONS3D = [
  { id: "dorado", name: "Dorado", color: "#e4b43a" },
  { id: "ciruela", name: "Ciruela", color: "#6a0d56" },
  { id: "natural", name: "Natural", color: "#c9a77c" },
] as const
export type RibbonId = (typeof RIBBONS3D)[number]["id"]
export const ribbonById = (id: RibbonId) => RIBBONS3D.find((r) => r.id === id)!

export const usedSpace = (items: string[]) => items.reduce((n, h) => n + (giftByHandle(h)?.size ?? 1), 0)

/** La caja más chica donde entra todo */
export function recommendBox(items: string[]): BoxCode {
  const need = usedSpace(items)
  return (BOXES.find((b) => b.capacity >= need)?.code ?? "L") as BoxCode
}

export const comboPrice = (c: Pick<Combo, "items" | "box">) =>
  c.items.reduce((n, h) => n + (giftByHandle(h)?.price ?? 0), 0) + boxByCode(c.box).price

export const money = (n: number) => `$ ${Math.round(n).toLocaleString("es-AR")}`

/** Lo que devuelve GET /store/gifting/experience */
export type ExperienceCatalog = {
  currency_code: string
  gifts: (Omit<Gift, "audience" | "shape"> & { audience: string[]; shape: string })[]
  combos: {
    code: string
    name: string
    audience: string
    description: string | null
    badge: string | null
    box_size_code: string
    finish: string
    items: string[]
  }[]
  box_sizes: { code: string; name: string; max_items: number; max_message_length: number; box_price: number; box_variant_id: string }[]
  card: { variant_id: string; title: string; price: number } | null
}

const AUDIENCE_IDS = new Set<string>(AUDIENCES.map((a) => a.id))

/** Tarjeta que lleva la dedicatoria (sin ella no se puede mandar mensaje) */
export let CARD: ExperienceCatalog["card"] = null

/** Registra el catálogo real. Lo llama CatalogProvider antes de mostrar la Experiencia. */
export function registerCatalog(catalog: ExperienceCatalog) {
  const gifts: Gift[] = catalog.gifts.map((g) => ({
    ...g,
    shape: g.shape as GiftShape,
    audience: g.audience.filter((a): a is Audience => AUDIENCE_IDS.has(a)),
  }))
  GIFTS.splice(0, GIFTS.length, ...gifts)
  const sizes = new Map(catalog.box_sizes.map((s) => [s.code, s]))
  for (const box of BOXES) {
    const size = sizes.get(box.code)
    if (size) {
      MESSAGE_LIMITS.set(box.code, size.max_message_length)
      box.price = size.box_price
      box.capacity = Math.min(box.slots, size.max_items)
    }
  }
  const combos: Combo[] = catalog.combos
    .filter((c) => AUDIENCE_IDS.has(c.audience) && sizes.has(c.box_size_code))
    .map((c) => ({
      id: c.code,
      name: c.name,
      audience: c.audience as Audience,
      description: c.description ?? "",
      items: c.items,
      box: c.box_size_code as BoxCode,
      finish: (c.finish === "marfil" ? "marfil" : "ciruela") as FinishId,
      ribbon: "dorado",
      badge: c.badge ?? undefined,
    }))
  COMBOS.splice(0, COMBOS.length, ...combos)
  CARD = catalog.card
}

