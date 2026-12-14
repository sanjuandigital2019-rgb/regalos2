/**
 * Vocabulario de regalos. Los productos se etiquetan con "grupo:opcion"
 * (por ejemplo "ocasion:cumpleanos") y el asistente y los filtros usan estas
 * etiquetas. Agregar una opcion aca la suma al admin y a la tienda.
 */

export type GiftTagOption = { value: string; label: string }

export type GiftTagGroup = {
  key: "intencion" | "ocasion" | "para" | "genero" | "gusto" | "edad"
  label: string
  options: GiftTagOption[]
}

export const GIFT_TAG_GROUPS: GiftTagGroup[] = [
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
]

export type GiftKind = "product" | "extra" | "card" | "box"

export const GIFT_KINDS: { value: GiftKind; label: string; description: string }[] = [
  { value: "product", label: "Producto", description: "Va dentro de las cajas y se vende suelto" },
  { value: "extra", label: "Extra", description: "Globo, envoltorio especial: se suma a la caja" },
  { value: "card", label: "Tarjeta", description: "Lleva el mensaje del regalo" },
  { value: "box", label: "Caja", description: "La caja física de un tamaño" },
]

export const giftTag = (group: GiftTagGroup["key"], option: string) => `${group}:${option}`

/** Separa "ocasion:cumpleanos" en grupo y opcion con sus nombres legibles. */
export function describeGiftTag(
  value: string
): { group: GiftTagGroup; option: GiftTagOption } | null {
  const [groupKey, optionValue] = value.split(":")
  const group = GIFT_TAG_GROUPS.find((g) => g.key === groupKey)
  const option = group?.options.find((o) => o.value === optionValue)
  return group && option ? { group, option } : null
}
