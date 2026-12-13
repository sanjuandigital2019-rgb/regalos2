import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"

import { GIFTING_MODULE } from "../modules/gifting"
import GiftingModuleService from "../modules/gifting/service"

/**
 * Lleva a Medusa el catalogo de la Experiencia que estaba escrito en la tienda:
 * los datos 3D de cada regalo (metadata "xp" del producto, por handle) y los
 * combos armados. No pisa nada: solo completa productos sin datos y crea los
 * combos si todavia no hay ninguno. Los productos que no existen se saltean.
 * Despues todo se edita desde el admin (Datos de regalo y Combos).
 */
export const XP_BY_HANDLE: Record<string, Record<string, unknown>> = {
  "vino-malbec-reserva": {
    short: "Malbec Reserva",
    shape: "bottle",
    color: "#2a0f17",
    detail: "#fbf7f1",
    size: 2,
    audience: ["adultos", "hombre", "mujer"],
  },
  "chocolate-premium": {
    short: "Chocolate",
    shape: "bar",
    color: "#3b1d12",
    detail: "#fec203",
    size: 1,
    audience: ["adultos", "mujer", "ninos", "para-vos"],
  },
  "alfajores-artesanales": {
    short: "Alfajores x6",
    shape: "stack",
    color: "#6b3a1e",
    detail: "#f5e6d2",
    size: 1,
    audience: ["ninos", "adultos", "hombre"],
  },
  "vela-aromatica-vainilla": {
    short: "Vela de vainilla",
    shape: "candle",
    color: "#fbf7f1",
    detail: "#4e023f",
    size: 1,
    audience: ["mujer", "para-vos", "adultos"],
  },
  "taza-ceramica": {
    short: "Taza pintada",
    shape: "mug",
    color: "#f3e4ec",
    detail: "#4e023f",
    size: 1,
    audience: ["adultos", "hombre", "mujer"],
  },
  "suculenta-maceta": {
    short: "Suculenta",
    shape: "plant",
    color: "#c0703f",
    detail: "#5f8f5a",
    size: 1,
    audience: ["mujer", "para-vos"],
  },
  "peluche-osito": { short: "Osito", shape: "bear", color: "#c99a6b", detail: "#4e023f", size: 1, audience: ["ninos"] },
  "set-arte": {
    short: "Set de arte",
    shape: "parcel",
    color: "#fec203",
    detail: "#e2553f",
    size: 1,
    audience: ["ninos"],
  },
  rompecabezas: {
    short: "Rompecabezas",
    shape: "board",
    color: "#d9b27c",
    detail: "#4f8fc0",
    size: 1,
    audience: ["ninos"],
  },
  "jabones-artesanales": {
    short: "Jabones x3",
    shape: "soaps",
    color: "#e9c7d6",
    detail: "#fbf7f1",
    size: 1,
    audience: ["mujer", "para-vos"],
  },
  "te-en-hebras": {
    short: "Té en hebras",
    shape: "tin",
    color: "#4e023f",
    detail: "#fec203",
    size: 1,
    audience: ["mujer", "para-vos", "adultos"],
  },
  "set-mate": {
    short: "Set de mate",
    shape: "mate",
    color: "#5b3a24",
    detail: "#c9ccd1",
    size: 1,
    audience: ["hombre", "adultos"],
  },
  "cafe-especialidad": {
    short: "Café 250 g",
    shape: "bag",
    color: "#2b1a12",
    detail: "#fec203",
    size: 1,
    audience: ["hombre", "adultos", "para-vos"],
  },
  "billetera-cuero": {
    short: "Billetera",
    shape: "parcel",
    color: "#5b2e18",
    detail: "#d9a520",
    size: 1,
    audience: ["hombre"],
  },
  "tabla-quesos": {
    short: "Picada",
    shape: "board",
    color: "#c8955c",
    detail: "#f2c94c",
    size: 2,
    audience: ["adultos", "hombre"],
  },
  "sales-de-bano": {
    short: "Sales de baño",
    shape: "jar",
    color: "#c7b6e6",
    detail: "#fbf7f1",
    size: 1,
    audience: ["para-vos", "mujer"],
  },
  "libro-relatos": {
    short: "Libro",
    shape: "book",
    color: "#4e023f",
    detail: "#fec203",
    size: 1,
    audience: ["para-vos", "adultos", "mujer", "hombre"],
  },
}

export const COMBOS = [
  {
    code: "ninos-aventura",
    name: "Pequeño aventurero",
    audience: "ninos",
    description: "Osito, set de arte y alfajores para merendar.",
    items: ["peluche-osito", "set-arte", "alfajores-artesanales"],
    box_size_code: "M",
    finish: "marfil",
    badge: "El más pedido",
    sort_order: 0,
  },
  {
    code: "ninos-dulce",
    name: "Tarde de juegos",
    audience: "ninos",
    description: "Rompecabezas de madera y chocolate.",
    items: ["rompecabezas", "chocolate-premium"],
    box_size_code: "S",
    finish: "marfil",
    badge: null,
    sort_order: 1,
  },
  {
    code: "mujer-spa",
    name: "Ritual de calma",
    audience: "mujer",
    description: "Vela, jabones artesanales y té en hebras.",
    items: ["vela-aromatica-vainilla", "jabones-artesanales", "te-en-hebras"],
    box_size_code: "M",
    finish: "ciruela",
    badge: "Favorito",
    sort_order: 2,
  },
  {
    code: "mujer-verde",
    name: "Rincón verde",
    audience: "mujer",
    description: "Suculenta, taza pintada y chocolate.",
    items: ["suculenta-maceta", "taza-ceramica", "chocolate-premium"],
    box_size_code: "M",
    finish: "marfil",
    badge: null,
    sort_order: 3,
  },
  {
    code: "hombre-mate",
    name: "Mateada de domingo",
    audience: "hombre",
    description: "Mate con bombilla, café de especialidad y alfajores.",
    items: ["set-mate", "cafe-especialidad", "alfajores-artesanales"],
    box_size_code: "M",
    finish: "marfil",
    badge: "Nuevo",
    sort_order: 4,
  },
  {
    code: "hombre-clasico",
    name: "Caballero",
    audience: "hombre",
    description: "Billetera de cuero y un Malbec Reserva.",
    items: ["billetera-cuero", "vino-malbec-reserva"],
    box_size_code: "M",
    finish: "ciruela",
    badge: null,
    sort_order: 5,
  },
  {
    code: "adultos-brindis",
    name: "Brindis para dos",
    audience: "adultos",
    description: "Malbec Reserva, picada y chocolate.",
    items: ["vino-malbec-reserva", "tabla-quesos", "chocolate-premium"],
    box_size_code: "L",
    finish: "ciruela",
    badge: "Premium",
    sort_order: 6,
  },
  {
    code: "adultos-cafe",
    name: "Sobremesa",
    audience: "adultos",
    description: "Taza pintada, café y alfajores.",
    items: ["taza-ceramica", "cafe-especialidad", "alfajores-artesanales"],
    box_size_code: "M",
    finish: "marfil",
    badge: null,
    sort_order: 7,
  },
  {
    code: "vos-pausa",
    name: "Mi pausa",
    audience: "para-vos",
    description: "Sales de baño, vela y un libro de relatos.",
    items: ["sales-de-bano", "vela-aromatica-vainilla", "libro-relatos"],
    box_size_code: "M",
    finish: "marfil",
    badge: "Autoregalo",
    sort_order: 8,
  },
  {
    code: "vos-dulce",
    name: "Dulce capricho",
    audience: "para-vos",
    description: "Chocolate, té en hebras y jabones.",
    items: ["chocolate-premium", "te-en-hebras", "jabones-artesanales"],
    box_size_code: "M",
    finish: "ciruela",
    badge: null,
    sort_order: 9,
  },
]

export default async function seedExperienceCatalog({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const products = container.resolve(Modules.PRODUCT)
  const gifting: GiftingModuleService = container.resolve(GIFTING_MODULE)

  const { data } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "metadata"],
    filters: { handle: Object.keys(XP_BY_HANDLE) },
  })
  let completed = 0
  for (const p of data) {
    const meta = (p.metadata ?? {}) as Record<string, unknown>
    if (meta.xp) continue
    await products.updateProducts(p.id, { metadata: { ...meta, xp: XP_BY_HANDLE[p.handle] } })
    completed++
  }

  const existing = await gifting.listGiftBundles({}, { select: ["id"], take: 1 })
  const handles = new Set(data.map((p) => p.handle))
  const combos = existing.length ? [] : COMBOS.filter((c) => c.items.every((h) => handles.has(h)))
  if (combos.length) {
    await gifting.createGiftBundles(combos.map((c) => ({ ...c, items: c.items as unknown as Record<string, unknown> })))
  }
  logger.info(`Experiencia: ${completed} productos con datos 3D, ${combos.length} combos creados.`)
}
