/**
 * Catálogo de la experiencia: regalos sueltos, combos armados por público y las cajas.
 * Precios de ejemplo en pesos (4500 = $4.500), a confirmar con los dueños.
 */

export type Audience = "ninos" | "adultos" | "mujer" | "hombre" | "para-vos"

/** Forma con la que el regalo se dibuja en 3D dentro de la caja */
export type GiftShape =
  | "bottle"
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
}

export const GIFTS: Gift[] = [
  { handle: "vino-malbec-reserva", title: "Vino Malbec Reserva", short: "Malbec Reserva", price: 12000, size: 2, audience: ["adultos", "hombre", "mujer"], shape: "bottle", color: "#2a0f17", detail: "#fbf7f1" },
  { handle: "chocolate-premium", title: "Chocolate Premium", short: "Chocolate", price: 4500, size: 1, audience: ["adultos", "mujer", "ninos", "para-vos"], shape: "bar", color: "#3b1d12", detail: "#fec203" },
  { handle: "alfajores-artesanales", title: "Alfajores artesanales x6", short: "Alfajores x6", price: 3800, size: 1, audience: ["ninos", "adultos", "hombre"], shape: "stack", color: "#6b3a1e", detail: "#f5e6d2" },
  { handle: "vela-aromatica-vainilla", title: "Vela aromática de vainilla", short: "Vela de vainilla", price: 6000, size: 1, audience: ["mujer", "para-vos", "adultos"], shape: "candle", color: "#fbf7f1", detail: "#4e023f" },
  { handle: "taza-ceramica", title: "Taza de cerámica pintada", short: "Taza pintada", price: 7000, size: 1, audience: ["adultos", "hombre", "mujer"], shape: "mug", color: "#f3e4ec", detail: "#4e023f" },
  { handle: "suculenta-maceta", title: "Suculenta en maceta", short: "Suculenta", price: 5500, size: 1, audience: ["mujer", "para-vos"], shape: "plant", color: "#c0703f", detail: "#5f8f5a" },
  { handle: "peluche-osito", title: "Osito de peluche", short: "Osito", price: 8500, size: 1, audience: ["ninos"], shape: "bear", color: "#c99a6b", detail: "#4e023f" },
  { handle: "set-arte", title: "Set de arte con crayones", short: "Set de arte", price: 6500, size: 1, audience: ["ninos"], shape: "parcel", color: "#fec203", detail: "#e2553f" },
  { handle: "rompecabezas", title: "Rompecabezas de madera", short: "Rompecabezas", price: 7500, size: 1, audience: ["ninos"], shape: "board", color: "#d9b27c", detail: "#4f8fc0" },
  { handle: "jabones-artesanales", title: "Jabones artesanales x3", short: "Jabones x3", price: 5200, size: 1, audience: ["mujer", "para-vos"], shape: "soaps", color: "#e9c7d6", detail: "#fbf7f1" },
  { handle: "te-en-hebras", title: "Té en hebras de autor", short: "Té en hebras", price: 4800, size: 1, audience: ["mujer", "para-vos", "adultos"], shape: "tin", color: "#4e023f", detail: "#fec203" },
  { handle: "set-mate", title: "Mate de calabaza con bombilla", short: "Set de mate", price: 11000, size: 1, audience: ["hombre", "adultos"], shape: "mate", color: "#5b3a24", detail: "#c9ccd1" },
  { handle: "cafe-especialidad", title: "Café de especialidad 250 g", short: "Café 250 g", price: 6800, size: 1, audience: ["hombre", "adultos", "para-vos"], shape: "bag", color: "#2b1a12", detail: "#fec203" },
  { handle: "billetera-cuero", title: "Billetera de cuero", short: "Billetera", price: 14500, size: 1, audience: ["hombre"], shape: "parcel", color: "#5b2e18", detail: "#d9a520" },
  { handle: "tabla-quesos", title: "Picada de quesos y fiambres", short: "Picada", price: 13500, size: 2, audience: ["adultos", "hombre"], shape: "board", color: "#c8955c", detail: "#f2c94c" },
  { handle: "sales-de-bano", title: "Sales de baño de lavanda", short: "Sales de baño", price: 5900, size: 1, audience: ["para-vos", "mujer"], shape: "jar", color: "#c7b6e6", detail: "#fbf7f1" },
  { handle: "libro-relatos", title: "Libro de relatos", short: "Libro", price: 9800, size: 1, audience: ["para-vos", "adultos", "mujer", "hombre"], shape: "book", color: "#4e023f", detail: "#fec203" },
]

export const giftByHandle = (handle: string) => GIFTS.find((g) => g.handle === handle)
export const giftImage = (handle: string) => `/productos/${handle}.svg`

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

export const COMBOS: Combo[] = [
  { id: "ninos-aventura", name: "Pequeño aventurero", audience: "ninos", description: "Osito, set de arte y alfajores para merendar.", items: ["peluche-osito", "set-arte", "alfajores-artesanales"], box: "M", finish: "marfil", ribbon: "ciruela", badge: "El más pedido" },
  { id: "ninos-dulce", name: "Tarde de juegos", audience: "ninos", description: "Rompecabezas de madera y chocolate.", items: ["rompecabezas", "chocolate-premium"], box: "S", finish: "marfil", ribbon: "dorado" },
  { id: "mujer-spa", name: "Ritual de calma", audience: "mujer", description: "Vela, jabones artesanales y té en hebras.", items: ["vela-aromatica-vainilla", "jabones-artesanales", "te-en-hebras"], box: "M", finish: "ciruela", ribbon: "dorado", badge: "Favorito" },
  { id: "mujer-verde", name: "Rincón verde", audience: "mujer", description: "Suculenta, taza pintada y chocolate.", items: ["suculenta-maceta", "taza-ceramica", "chocolate-premium"], box: "M", finish: "marfil", ribbon: "ciruela" },
  { id: "hombre-mate", name: "Mateada de domingo", audience: "hombre", description: "Mate con bombilla, café de especialidad y alfajores.", items: ["set-mate", "cafe-especialidad", "alfajores-artesanales"], box: "M", finish: "marfil", ribbon: "ciruela", badge: "Nuevo" },
  { id: "hombre-clasico", name: "Caballero", audience: "hombre", description: "Billetera de cuero y un Malbec Reserva.", items: ["billetera-cuero", "vino-malbec-reserva"], box: "M", finish: "ciruela", ribbon: "dorado" },
  { id: "adultos-brindis", name: "Brindis para dos", audience: "adultos", description: "Malbec Reserva, picada y chocolate.", items: ["vino-malbec-reserva", "tabla-quesos", "chocolate-premium"], box: "L", finish: "ciruela", ribbon: "dorado", badge: "Premium" },
  { id: "adultos-cafe", name: "Sobremesa", audience: "adultos", description: "Taza pintada, café y alfajores.", items: ["taza-ceramica", "cafe-especialidad", "alfajores-artesanales"], box: "M", finish: "marfil", ribbon: "natural" },
  { id: "vos-pausa", name: "Mi pausa", audience: "para-vos", description: "Sales de baño, vela y un libro de relatos.", items: ["sales-de-bano", "vela-aromatica-vainilla", "libro-relatos"], box: "M", finish: "marfil", ribbon: "dorado", badge: "Autoregalo" },
  { id: "vos-dulce", name: "Dulce capricho", audience: "para-vos", description: "Chocolate, té en hebras y jabones.", items: ["chocolate-premium", "te-en-hebras", "jabones-artesanales"], box: "M", finish: "ciruela", ribbon: "natural" },
]

export const comboById = (id: string) => COMBOS.find((c) => c.id === id)

/** La caja va incluida en el precio: no se cobra ni se muestra aparte (pedido de los dueños) */
export const BOXES = [
  { code: "S", name: "Chica", slots: 2, capacity: 2, price: 0, size: [1.7, 0.78, 1.25] },
  { code: "M", name: "Mediana", slots: 3, capacity: 3, price: 0, size: [2.35, 0.86, 1.4] },
  { code: "L", name: "Grande", slots: 5, capacity: 5, price: 0, size: [2.6, 0.92, 2.05] },
] as const
export type BoxCode = (typeof BOXES)[number]["code"]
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
