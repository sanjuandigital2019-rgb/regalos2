import { and, eq, inArray, sql } from "drizzle-orm"

import type { HttpTypes } from "../../lib/store-types"
import type { DbOrTx } from "../db"
import * as s from "../db/schema"

export const CURRENCY = "ars"

/** Disponible por variante: stock menos reservado, sumando los puntos activos. */
export async function availableByVariant(db: DbOrTx, variantIds?: string[]): Promise<Map<string, number>> {
  if (variantIds && !variantIds.length) return new Map()
  const rows = await db
    .select({
      variantId: s.stockLevel.variantId,
      available: sql<number>`coalesce(sum(greatest(${s.stockLevel.quantity} - ${s.stockLevel.reserved}, 0)), 0)::int`,
    })
    .from(s.stockLevel)
    .innerJoin(s.partnerPoint, eq(s.partnerPoint.id, s.stockLevel.pointId))
    .where(and(eq(s.partnerPoint.isActive, true), variantIds ? inArray(s.stockLevel.variantId, variantIds) : undefined))
    .groupBy(s.stockLevel.variantId)
  return new Map(rows.map((r) => [r.variantId, Number(r.available)]))
}

type ProductRow = typeof s.product.$inferSelect
type VariantRow = typeof s.productVariant.$inferSelect

export function priceOf(v: Pick<VariantRow, "price" | "compareAtPrice">): HttpTypes.StoreCalculatedPrice {
  const onSale = v.compareAtPrice !== null && v.compareAtPrice > v.price
  return {
    calculated_amount: v.price,
    original_amount: onSale ? v.compareAtPrice : v.price,
    currency_code: CURRENCY,
    calculated_price: { price_list_type: onSale ? "sale" : null },
  }
}

const optionId = (productId: string, title: string) => `opt_${productId}_${title}`
const optionValueId = (productId: string, title: string, value: string) => `optval_${productId}_${title}_${value}`

export function toStoreVariant(p: ProductRow, v: VariantRow, available: number): HttpTypes.StoreProductVariant {
  return {
    id: v.id,
    title: v.title,
    sku: v.sku,
    product_id: p.id,
    options: Object.entries(v.options ?? {}).map(([title, value]) => ({
      id: optionValueId(p.id, title, value),
      value,
      option_id: optionId(p.id, title),
    })),
    calculated_price: priceOf(v),
    inventory_quantity: v.manageInventory ? available : null,
    manage_inventory: v.manageInventory,
    allow_backorder: false,
    images: [],
    thumbnail: p.thumbnail,
  }
}

/**
 * Productos publicados con todo lo que muestra la tienda: variantes con precio
 * y disponible, fotos, categorias, coleccion y datos de regalo.
 */
export async function loadPublishedProducts(
  db: DbOrTx,
  where?: { ids?: string[]; handles?: string[] }
): Promise<HttpTypes.StoreProduct[]> {
  const conditions = [eq(s.product.status, "published")]
  if (where?.ids) conditions.push(inArray(s.product.id, where.ids.length ? where.ids : ["-"]))
  if (where?.handles) conditions.push(inArray(s.product.handle, where.handles.length ? where.handles : ["-"]))
  const products = await db
    .select()
    .from(s.product)
    .where(and(...conditions))
    .orderBy(s.product.createdAt)
  if (!products.length) return []
  const ids = products.map((p) => p.id)

  const [variants, images, cats, collections] = await Promise.all([
    db
      .select()
      .from(s.productVariant)
      .where(inArray(s.productVariant.productId, ids))
      .orderBy(s.productVariant.sortOrder, s.productVariant.createdAt),
    db
      .select()
      .from(s.productImage)
      .where(inArray(s.productImage.productId, ids))
      .orderBy(s.productImage.sortOrder, s.productImage.createdAt),
    db
      .select({
        productId: s.productCategory.productId,
        id: s.category.id,
        name: s.category.name,
        handle: s.category.handle,
        parentId: s.category.parentId,
      })
      .from(s.productCategory)
      .innerJoin(s.category, eq(s.category.id, s.productCategory.categoryId))
      .where(and(inArray(s.productCategory.productId, ids), eq(s.category.isActive, true))),
    db.select().from(s.collection),
  ])
  const available = await availableByVariant(
    db,
    variants.map((v) => v.id)
  )
  const collectionById = new Map(collections.map((c) => [c.id, c]))

  return products.map((p) => {
    const collection = p.collectionId ? collectionById.get(p.collectionId) : undefined
    return {
      id: p.id,
      handle: p.handle,
      title: p.title,
      subtitle: p.subtitle,
      description: p.description,
      thumbnail: p.thumbnail,
      images: images.filter((i) => i.productId === p.id).map((i, rank) => ({ id: i.id, url: i.url, rank })),
      options: (p.options ?? []).map((o) => ({
        id: optionId(p.id, o.title),
        title: o.title,
        values: o.values.map((value) => ({
          id: optionValueId(p.id, o.title, value),
          value,
          option_id: optionId(p.id, o.title),
        })),
      })),
      variants: variants.filter((v) => v.productId === p.id).map((v) => toStoreVariant(p, v, available.get(v.id) ?? 0)),
      tags: p.tags.map((value) => ({ id: value, value })),
      categories: cats
        .filter((c) => c.productId === p.id)
        .map((c) => ({ id: c.id, name: c.name, handle: c.handle, parent_category_id: c.parentId })),
      collection: collection ? { id: collection.id, title: collection.title, handle: collection.handle } : null,
      collection_id: p.collectionId,
      metadata: { gift_kind: p.giftKind, ...(p.xp ? { xp: p.xp } : {}) },
      created_at: p.createdAt.toISOString(),
    }
  })
}

export async function loadCategories(db: DbOrTx): Promise<HttpTypes.StoreProductCategory[]> {
  const rows = await db
    .select()
    .from(s.category)
    .where(eq(s.category.isActive, true))
    .orderBy(s.category.sortOrder, s.category.name)
  const byId = new Map<string, HttpTypes.StoreProductCategory>(
    rows.map((c) => [
      c.id,
      {
        id: c.id,
        name: c.name,
        handle: c.handle,
        description: c.description,
        parent_category_id: c.parentId,
        rank: c.sortOrder,
        category_children: [],
      },
    ])
  )
  for (const c of Array.from(byId.values())) {
    const parent = c.parent_category_id ? byId.get(c.parent_category_id) : undefined
    if (parent) {
      c.parent_category = { ...parent, category_children: undefined }
      parent.category_children!.push(c)
    }
  }
  return Array.from(byId.values())
}

export async function loadCollections(db: DbOrTx): Promise<HttpTypes.StoreCollection[]> {
  const rows = await db.select().from(s.collection).orderBy(s.collection.title)
  return rows.map((c) => ({ id: c.id, title: c.title, handle: c.handle }))
}
