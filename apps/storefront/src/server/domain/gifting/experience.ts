/**
 * Datos de la Experiencia (armado 3D de la caja). Se guardan en la metadata del
 * producto, en la clave "xp", y se editan desde el widget "Datos de regalo".
 */

export const XP_AUDIENCES = [
  { value: "ninos", label: "Niños" },
  { value: "mujer", label: "Mujer" },
  { value: "hombre", label: "Hombre" },
  { value: "adultos", label: "Adultos" },
  { value: "para-vos", label: "Para vos" },
] as const
export type XpAudience = (typeof XP_AUDIENCES)[number]["value"]

export const XP_SHAPES = [
  { value: "bottle", label: "Botella de vino" },
  { value: "flask", label: "Botella infantil o térmica" },
  { value: "mug", label: "Taza" },
  { value: "candle", label: "Vela" },
  { value: "bar", label: "Tableta" },
  { value: "plant", label: "Planta" },
  { value: "stack", label: "Pila (alfajores)" },
  { value: "bear", label: "Peluche" },
  { value: "parcel", label: "Paquete" },
  { value: "tin", label: "Lata" },
  { value: "mate", label: "Mate" },
  { value: "book", label: "Libro" },
  { value: "board", label: "Tabla" },
  { value: "soaps", label: "Jabones" },
  { value: "jar", label: "Frasco" },
  { value: "bag", label: "Bolsa" },
] as const
export type XpShape = (typeof XP_SHAPES)[number]["value"]

export const XP_FINISHES = ["ciruela", "marfil"] as const
export type XpFinish = (typeof XP_FINISHES)[number]

export type XpData = {
  /** Nombre corto para la caja ("Malbec Reserva") */
  short: string
  shape: XpShape
  /** Colores del regalo en 3D: principal y detalle */
  color: string
  detail: string
  /** Lugar que ocupa en la caja: 1 normal, 2 grande */
  size: 1 | 2
  /** Usar la foto de portada en el dibujo (los datos viejos no lo traen: vale si) */
  photo: boolean
  audience: XpAudience[]
}

const HEX = /^#[0-9a-f]{6}$/i

/**
 * Lee y valida los datos de la Experiencia de un producto. Devuelve null si
 * faltan o no son validos: ese producto no se ofrece en la Experiencia.
 */
export function readXp(metadata: Record<string, unknown> | null | undefined, fallbackTitle = ""): XpData | null {
  const xp = metadata?.xp as Partial<XpData> | undefined
  if (!xp || typeof xp !== "object") return null
  const shape = XP_SHAPES.find((s) => s.value === xp.shape)?.value
  const audience = Array.isArray(xp.audience)
    ? xp.audience.filter((a): a is XpAudience => XP_AUDIENCES.some((x) => x.value === a))
    : []
  if (!shape || !audience.length) return null
  return {
    short: typeof xp.short === "string" && xp.short.trim() ? xp.short.trim().slice(0, 40) : fallbackTitle,
    shape,
    color: typeof xp.color === "string" && HEX.test(xp.color) ? xp.color : "#4e023f",
    detail: typeof xp.detail === "string" && HEX.test(xp.detail) ? xp.detail : "#fec203",
    size: xp.size === 2 ? 2 : 1,
    photo: xp.photo !== false,
    audience,
  }
}
