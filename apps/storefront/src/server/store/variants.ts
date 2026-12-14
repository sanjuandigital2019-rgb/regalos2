import { and, eq, inArray } from "drizzle-orm"

import type { DbOrTx } from "../db"
import * as s from "../db/schema"

export type PricedVariant = {
  id: string
  product_id: string
  product_handle: string
  product_title: string
  variant_title: string
  /** Nombre para mostrar: el del producto */
  title: string
  sku: string | null
  price: number
  compare_at_price: number | null
  gift_kind: "product" | "extra" | "card" | "box"
  thumbnail: string | null
  published: boolean
  manage_inventory: boolean
  /** Suma de los puntos activos (Number.MAX_SAFE_INTEGER si no controla stock) */
  available: number
  /** Disponible en cada punto activo; null si no controla stock */
  by_point: Record<string, number> | null
}

/** Precio, tipo y stock en vivo (sin cache) de cada variante: lo usan el carrito y el pago. */
export async function loadVariants(db: DbOrTx, variantIds: string[]): Promise<Map<string, PricedVariant>> {
  const ids = Array.from(new Set(variantIds))
  if (!ids.length) return new Map()
  const rows = await db
    .select({ v: s.productVariant, p: s.product })
    .from(s.productVariant)
    .innerJoin(s.product, eq(s.product.id, s.productVariant.productId))
    .where(inArray(s.productVariant.id, ids))
  const points = await db
    .select({ id: s.partnerPoint.id })
    .from(s.partnerPoint)
    .where(eq(s.partnerPoint.isActive, true))
  const levels = await db
    .select()
    .from(s.stockLevel)
    .where(
      and(
        inArray(s.stockLevel.variantId, ids),
        inArray(s.stockLevel.pointId, points.length ? points.map((p) => p.id) : ["-"])
      )
    )

  const result = new Map<string, PricedVariant>()
  for (const { v, p } of rows) {
    let byPoint: Record<string, number> | null = null
    let available = Number.MAX_SAFE_INTEGER
    if (v.manageInventory) {
      byPoint = Object.fromEntries(points.map((pt) => [pt.id, 0]))
      for (const l of levels.filter((l) => l.variantId === v.id)) {
        byPoint[l.pointId] = Math.max(0, l.quantity - l.reserved)
      }
      available = Object.values(byPoint).reduce((a, b) => a + b, 0)
    }
    result.set(v.id, {
      id: v.id,
      product_id: p.id,
      product_handle: p.handle,
      product_title: p.title,
      variant_title: v.title,
      title: p.title,
      sku: v.sku,
      price: v.price,
      compare_at_price: v.compareAtPrice,
      gift_kind: p.giftKind,
      thumbnail: p.thumbnail,
      published: p.status === "published",
      manage_inventory: v.manageInventory,
      available,
      by_point: byPoint,
    })
  }
  return result
}
