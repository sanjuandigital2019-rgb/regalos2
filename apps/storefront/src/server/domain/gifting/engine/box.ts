/**
 * Reglas del armador de cajas. Los precios llegan siempre desde el catalogo
 * (nunca del navegador) y el stock es el disponible sumando todos los puntos;
 * el motor logistico verifica despues que un punto pueda armar la caja entera.
 */

export type BoxRules = {
  code: string
  name: string
  max_items: number
  max_extras: number
  max_message_length: number
  /** Precio de la caja fisica (variante vinculada al tamano) */
  box_price: number
}

export type BoxLineKind = "product" | "extra" | "card"

export type BoxLine = {
  variant_id: string
  title?: string
  kind: BoxLineKind
  quantity: number
  unit_price: number
}

export type BoxDraft = {
  size: BoxRules
  lines: BoxLine[]
  message?: string | null
}

export type BoxIssueCode =
  | "empty"
  | "invalid_quantity"
  | "too_many_items"
  | "too_many_extras"
  | "too_many_cards"
  | "message_without_card"
  | "message_too_long"
  | "out_of_stock"
  | "split_stock"

export type BoxIssue = {
  code: BoxIssueCode
  message: string
  variant_id?: string
}

export type BoxTotals = {
  items_count: number
  extras_count: number
  box_amount: number
  products_amount: number
  extras_amount: number
  card_amount: number
  total: number
}

export type BoxValidation = {
  valid: boolean
  issues: BoxIssue[]
  totals: BoxTotals
}

const round2 = (value: number) => Math.round(value * 100) / 100

function sumBy(lines: BoxLine[], kind: BoxLineKind, pick: (l: BoxLine) => number): number {
  return lines.filter((l) => l.kind === kind).reduce((acc, l) => acc + pick(l), 0)
}

export function priceBox(draft: BoxDraft): BoxTotals {
  const amount = (l: BoxLine) => l.quantity * l.unit_price
  const productsAmount = round2(sumBy(draft.lines, "product", amount))
  const extrasAmount = round2(sumBy(draft.lines, "extra", amount))
  const cardAmount = round2(sumBy(draft.lines, "card", amount))
  return {
    items_count: sumBy(draft.lines, "product", (l) => l.quantity),
    extras_count: sumBy(draft.lines, "extra", (l) => l.quantity),
    box_amount: draft.size.box_price,
    products_amount: productsAmount,
    extras_amount: extrasAmount,
    card_amount: cardAmount,
    total: round2(draft.size.box_price + productsAmount + extrasAmount + cardAmount),
  }
}

/**
 * Valida una caja armada por el cliente.
 * @param available stock disponible por variante, sumando todos los puntos
 */
export function validateBox(
  draft: BoxDraft,
  available?: Record<string, number>
): BoxValidation {
  const issues: BoxIssue[] = []
  const totals = priceBox(draft)
  const { size } = draft

  for (const line of draft.lines) {
    if (!Number.isInteger(line.quantity) || line.quantity <= 0) {
      issues.push({
        code: "invalid_quantity",
        message: "La cantidad de cada producto tiene que ser un numero entero mayor a cero.",
        variant_id: line.variant_id,
      })
    }
  }

  if (totals.items_count === 0) {
    issues.push({ code: "empty", message: "La caja necesita al menos un producto." })
  }
  if (totals.items_count > size.max_items) {
    issues.push({
      code: "too_many_items",
      message: `La caja ${size.name} admite hasta ${size.max_items} productos.`,
    })
  }
  if (totals.extras_count > size.max_extras) {
    issues.push({
      code: "too_many_extras",
      message: `La caja ${size.name} admite hasta ${size.max_extras} extras.`,
    })
  }

  const cards = sumBy(draft.lines, "card", (l) => l.quantity)
  if (cards > 1) {
    issues.push({ code: "too_many_cards", message: "Cada caja lleva una sola tarjeta." })
  }
  const message = draft.message?.trim() ?? ""
  if (message && cards === 0) {
    issues.push({
      code: "message_without_card",
      message: "Para incluir un mensaje hay que agregar una tarjeta.",
    })
  }
  if (message.length > size.max_message_length) {
    issues.push({
      code: "message_too_long",
      message: `El mensaje puede tener hasta ${size.max_message_length} caracteres.`,
    })
  }

  if (available) {
    const needed = new Map<string, number>()
    for (const line of draft.lines) {
      needed.set(line.variant_id, (needed.get(line.variant_id) ?? 0) + line.quantity)
    }
    for (const [variantId, quantity] of needed) {
      if ((available[variantId] ?? 0) < quantity) {
        const title = draft.lines.find((l) => l.variant_id === variantId)?.title
        issues.push({
          code: "out_of_stock",
          message: `No hay stock suficiente de ${title ?? "un producto"}.`,
          variant_id: variantId,
        })
      }
    }
  }

  return { valid: issues.length === 0, issues, totals }
}

/** Cantidad de cada variante que lleva la caja (mas la caja misma, si se indica). */
export function boxNeeds(lines: Pick<BoxLine, "variant_id" | "quantity">[], boxVariantId?: string): Map<string, number> {
  const needed = new Map<string, number>()
  for (const line of lines) {
    needed.set(line.variant_id, (needed.get(line.variant_id) ?? 0) + line.quantity)
  }
  if (boxVariantId) {
    needed.set(boxVariantId, (needed.get(boxVariantId) ?? 0) + 1)
  }
  return needed
}

/**
 * Puntos que pueden armar la caja completa. Una caja sale de un solo punto, asi
 * que no alcanza con que la suma de todos los puntos tenga stock.
 * @param perPoint disponible por punto y por variante; una variante sin control de stock no figura
 * @param unlimited variantes que no controlan stock
 */
export function pointsWithWholeBox(
  needed: Map<string, number>,
  perPoint: Record<string, Record<string, number>>,
  unlimited: Set<string> = new Set()
): string[] {
  return Object.entries(perPoint)
    .filter(([, stock]) =>
      [...needed].every(([variantId, quantity]) => unlimited.has(variantId) || (stock[variantId] ?? 0) >= quantity)
    )
    .map(([pointId]) => pointId)
}

export const SPLIT_STOCK_MESSAGE =
  "Ningún local tiene todo lo de esta caja junto. Cambiá algún producto o bajá una cantidad."

/** Agrupa las lineas de una caja en el carrito: una caja fisica mas su contenido. */
export function cartItemsForBox(
  boxVariantId: string,
  lines: Pick<BoxLine, "variant_id" | "kind" | "quantity">[],
  meta: { group_id: string; size_code: string; message?: string | null; finish?: string | null }
) {
  const message = meta.message?.trim() || null
  const base = { gift_box_id: meta.group_id, gift_box_size: meta.size_code }
  const finish = meta.finish ? { gift_box_finish: meta.finish } : {}
  return [
    { variant_id: boxVariantId, quantity: 1, metadata: { ...base, ...finish, gift_box_role: "box" } },
    ...lines.map((l) => ({
      variant_id: l.variant_id,
      quantity: l.quantity,
      metadata: {
        ...base,
        gift_box_role: l.kind,
        ...(l.kind === "card" && message ? { gift_message: message } : {}),
      },
    })),
  ]
}
