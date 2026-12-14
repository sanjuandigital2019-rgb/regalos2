import { asc, eq } from "drizzle-orm"

import type { DbOrTx } from "../db"
import * as s from "../db/schema"
import {
  type BoxLine,
  type BoxLineKind,
  boxNeeds,
  type BoxRules,
  type BoxValidation,
  pointsWithWholeBox,
  SPLIT_STOCK_MESSAGE,
  validateBox,
} from "../domain/gifting/engine/box"
import { AppError } from "../errors"
import { loadVariants } from "./variants"

export type BoxRequest = {
  size_code: string
  lines: { variant_id: string; quantity: number }[]
  message?: string | null
}

export type BoxSizeInfo = BoxRules & {
  id: string
  description: string | null
  box_variant_id: string
}

export type BoxQuote = BoxValidation & {
  size: BoxSizeInfo
  currency_code: string
  lines: (BoxLine & { thumbnail: string | null })[]
}

const KINDS: BoxLineKind[] = ["product", "extra", "card"]

/** Tamaños de caja activos con su caja fisica (variante) y precio. */
export async function loadBoxSizes(db: DbOrTx): Promise<BoxSizeInfo[]> {
  const sizes = await db
    .select()
    .from(s.giftBoxSize)
    .where(eq(s.giftBoxSize.isActive, true))
    .orderBy(asc(s.giftBoxSize.sortOrder))
  const variants = await loadVariants(
    db,
    sizes.map((x) => x.variantId).filter((id): id is string => Boolean(id))
  )
  return sizes
    .filter((x) => x.variantId && variants.get(x.variantId)?.published)
    .map((x) => ({
      id: x.id,
      code: x.code,
      name: x.name,
      description: x.description,
      max_items: x.maxItems,
      max_extras: x.maxExtras,
      max_message_length: x.maxMessageLength,
      box_variant_id: x.variantId!,
      box_price: variants.get(x.variantId!)?.price ?? 0,
    }))
}

/** Valida una caja y la precia con los precios y el stock reales del catalogo. */
export async function quoteBox(db: DbOrTx, request: BoxRequest): Promise<BoxQuote> {
  const sizes = await loadBoxSizes(db)
  const size = sizes.find((x) => x.code === request.size_code)
  if (!size) {
    throw new AppError(AppError.Types.NOT_FOUND, `No existe el tamaño de caja "${request.size_code}".`)
  }
  const variants = await loadVariants(db, [...request.lines.map((l) => l.variant_id), size.box_variant_id])
  const lines: BoxQuote["lines"] = []
  for (const line of request.lines) {
    const variant = variants.get(line.variant_id)
    if (!variant || !variant.published) {
      throw new AppError(AppError.Types.NOT_FOUND, "Uno de los productos ya no está disponible.")
    }
    const kind = KINDS.find((k) => k === variant.gift_kind)
    if (!kind) {
      throw new AppError(AppError.Types.INVALID_DATA, `"${variant.title}" no se puede poner en una caja.`)
    }
    lines.push({
      variant_id: variant.id,
      title: variant.title,
      kind,
      quantity: line.quantity,
      unit_price: variant.price,
      thumbnail: variant.thumbnail,
    })
  }

  const available = Object.fromEntries(Array.from(variants).map(([id, v]) => [id, v.available]))
  const validation = validateBox({ size, lines, message: request.message }, available)

  // Una caja se arma en un solo punto: tiene que haber uno con todo, caja incluida
  if (!validation.issues.some((i) => i.code === "out_of_stock")) {
    const limited = Array.from(variants.values()).filter((v) => v.by_point)
    if (limited.length) {
      const perPoint: Record<string, Record<string, number>> = {}
      for (const v of limited) {
        for (const [pointId, qty] of Object.entries(v.by_point!)) {
          perPoint[pointId] = { ...perPoint[pointId], [v.id]: qty }
        }
      }
      const unlimited = new Set(
        Array.from(variants.values())
          .filter((v) => !v.by_point)
          .map((v) => v.id)
      )
      if (!pointsWithWholeBox(boxNeeds(lines, size.box_variant_id), perPoint, unlimited).length) {
        validation.issues.push({ code: "split_stock", message: SPLIT_STOCK_MESSAGE })
        validation.valid = false
      }
    }
  }
  return { ...validation, size, currency_code: "ars", lines }
}
