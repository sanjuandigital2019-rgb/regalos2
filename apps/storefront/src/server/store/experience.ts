import { asc, eq } from "drizzle-orm"

import type { DbOrTx } from "../db"
import * as s from "../db/schema"
import { readXp, type XpData } from "../domain/gifting/experience"
import { type BoxSizeInfo, loadBoxSizes } from "./gift-box"
import { loadVariants } from "./variants"

export type XpGift = XpData & {
  handle: string
  title: string
  variant_id: string
  price: number
  thumbnail: string | null
  available: number
}

export type XpCombo = {
  code: string
  name: string
  audience: string
  description: string | null
  badge: string | null
  box_size_code: string
  finish: string
  items: string[]
}

export type ExperienceCatalog = {
  currency_code: string
  gifts: XpGift[]
  combos: XpCombo[]
  box_sizes: BoxSizeInfo[]
  /** Tarjeta que lleva la dedicatoria: sin ella no se puede mandar mensaje */
  card: { variant_id: string; title: string; price: number } | null
}

/**
 * Todo lo que necesita la Experiencia, con precios y stock reales: los regalos
 * con datos 3D, los combos activos que se pueden armar hoy, los tamaños de
 * caja y la tarjeta de la dedicatoria.
 */
export async function loadExperienceCatalog(db: DbOrTx): Promise<ExperienceCatalog> {
  const products = await db.select().from(s.product).where(eq(s.product.status, "published"))
  const firstVariants = await db
    .select({ id: s.productVariant.id, productId: s.productVariant.productId })
    .from(s.productVariant)
    .orderBy(asc(s.productVariant.sortOrder), asc(s.productVariant.createdAt))
  const firstByProduct = new Map<string, string>()
  for (const v of firstVariants) if (!firstByProduct.has(v.productId)) firstByProduct.set(v.productId, v.id)

  const variants = await loadVariants(db, Array.from(firstByProduct.values()))
  const gifts: XpGift[] = []
  let card: ExperienceCatalog["card"] = null
  for (const p of products) {
    const variant = variants.get(firstByProduct.get(p.id) ?? "")
    if (!variant) continue
    if (p.giftKind === "card" && !card && variant.available > 0) {
      card = { variant_id: variant.id, title: p.title, price: variant.price }
    }
    const xp = readXp({ xp: p.xp }, p.title)
    if (p.giftKind !== "product" || !xp) continue
    gifts.push({
      ...xp,
      handle: p.handle,
      title: p.title,
      variant_id: variant.id,
      price: variant.price,
      thumbnail: p.thumbnail,
      available: Math.min(variant.available, 99),
    })
  }

  const boxSizes = await loadBoxSizes(db)
  const sizeCodes = new Set(boxSizes.map((b) => b.code))
  const inStock = new Set(gifts.filter((g) => g.available > 0).map((g) => g.handle))
  const combos = (
    await db.select().from(s.giftCombo).where(eq(s.giftCombo.isActive, true)).orderBy(asc(s.giftCombo.sortOrder))
  )
    .map((c) => ({
      code: c.code,
      name: c.name,
      audience: c.audience,
      description: c.description,
      badge: c.badge,
      box_size_code: c.boxSizeCode,
      finish: c.finish,
      items: Array.isArray(c.items) ? c.items : [],
    }))
    // Solo los que hoy se pueden armar
    .filter((c) => sizeCodes.has(c.box_size_code) && c.items.length && c.items.every((h) => inStock.has(h)))

  return { currency_code: "ars", gifts, combos, box_sizes: boxSizes, card }
}
