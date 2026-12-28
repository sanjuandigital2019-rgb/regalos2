import { and, asc, desc, eq, ilike, inArray, ne, or, sql } from "drizzle-orm"

import type { DbOrTx } from "../db"
import * as s from "../db/schema"
import { readXp, type XpData } from "../domain/gifting/experience"
import { GIFT_TAG_GROUPS, giftTag } from "../domain/gifting/vocabulary"
import { AppError } from "../errors"
import { newId } from "../ids"

const clip = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "")

export const slugify = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)

const VALID_TAGS = new Set(GIFT_TAG_GROUPS.flatMap((g) => g.options.map((o) => giftTag(g.key, o.value))))

export async function listProducts(db: DbOrTx, q = "") {
  const search = q.trim().slice(0, 80)
  return db
    .select({
      id: s.product.id,
      title: s.product.title,
      handle: s.product.handle,
      status: s.product.status,
      giftKind: s.product.giftKind,
      thumbnail: s.product.thumbnail,
      price: s.productVariant.price,
      sku: s.productVariant.sku,
      updatedAt: s.product.updatedAt,
    })
    .from(s.product)
    .leftJoin(s.productVariant, eq(s.productVariant.productId, s.product.id))
    .where(search ? or(ilike(s.product.title, `%${search}%`), ilike(s.productVariant.sku, `%${search}%`)) : undefined)
    .orderBy(desc(s.product.updatedAt))
    .limit(300)
}

export async function productForEdit(db: DbOrTx, id: string) {
  const [p] = await db.select().from(s.product).where(eq(s.product.id, id))
  if (!p) return null
  const [variants, images, cats] = await Promise.all([
    db
      .select()
      .from(s.productVariant)
      .where(eq(s.productVariant.productId, id))
      .orderBy(asc(s.productVariant.sortOrder)),
    db
      .select()
      .from(s.productImage)
      .where(eq(s.productImage.productId, id))
      .orderBy(asc(s.productImage.sortOrder), asc(s.productImage.createdAt)),
    db
      .select({ categoryId: s.productCategory.categoryId })
      .from(s.productCategory)
      .where(eq(s.productCategory.productId, id)),
  ])
  return { product: p, variant: variants[0] ?? null, images, categoryIds: cats.map((c) => c.categoryId) }
}

export type ProductInput = {
  title: string
  handle?: string
  subtitle?: string
  description?: string
  status: "draft" | "published"
  giftKind: "product" | "extra" | "card" | "box"
  tags: string[]
  categoryIds: string[]
  collectionId?: string | null
  price: number
  compareAtPrice?: number | null
  sku?: string
  manageInventory: boolean
  xp?: Partial<XpData> | null
}

function readInput(input: ProductInput) {
  const title = clip(input.title, 140)
  if (!title) throw new AppError(AppError.Types.INVALID_DATA, "Escribí el nombre del producto.")
  const handle = slugify(clip(input.handle, 80) || title)
  if (!handle) throw new AppError(AppError.Types.INVALID_DATA, "El nombre necesita letras o números.")
  if (!Number.isInteger(input.price) || input.price < 0 || input.price > 100_000_000) {
    throw new AppError(AppError.Types.INVALID_DATA, "El precio tiene que ser un número entero de pesos.")
  }
  const compare = input.compareAtPrice ?? null
  if (compare !== null && (!Number.isInteger(compare) || compare <= input.price)) {
    throw new AppError(
      AppError.Types.INVALID_DATA,
      "El precio anterior tiene que ser mayor que el precio actual (o quedar vacío)."
    )
  }
  if (!["draft", "published"].includes(input.status) || !["product", "extra", "card", "box"].includes(input.giftKind)) {
    throw new AppError(AppError.Types.INVALID_DATA, "Revisá el estado y el tipo de regalo.")
  }
  const sku = clip(input.sku, 60) || null
  const xp = input.xp ? readXp({ xp: input.xp }, title) : null
  if (input.xp && !xp) {
    throw new AppError(
      AppError.Types.INVALID_DATA,
      input.xp.shape
        ? "Para que aparezca en la Experiencia 3D, marcá al menos una opción en «Para quién»."
        : "Para que aparezca en la Experiencia 3D, elegí la «Forma»: el nombre corto solo es el texto. Si no querés que aparezca, vaciá el nombre corto y destildá «Para quién»."
    )
  }
  return {
    product: {
      title,
      handle,
      subtitle: clip(input.subtitle, 200) || null,
      description: clip(input.description, 4000) || null,
      status: input.status,
      giftKind: input.giftKind,
      tags: Array.from(new Set(input.tags.filter((t) => VALID_TAGS.has(t)))).slice(0, 40),
      collectionId: input.collectionId || null,
      xp,
    },
    variant: { price: input.price, compareAtPrice: compare, sku, manageInventory: input.manageInventory },
  }
}

async function ensureUnique(db: DbOrTx, handle: string, sku: string | null, productId: string | null) {
  const [byHandle] = await db
    .select({ id: s.product.id })
    .from(s.product)
    .where(productId ? and(eq(s.product.handle, handle), ne(s.product.id, productId)) : eq(s.product.handle, handle))
  if (byHandle)
    throw new AppError(
      AppError.Types.CONFLICT,
      `Ya hay un producto con la dirección "${handle}". Cambiá el nombre o la dirección.`
    )
  if (sku) {
    const [bySku] = await db
      .select({ id: s.productVariant.id })
      .from(s.productVariant)
      .where(
        productId
          ? and(eq(s.productVariant.sku, sku), ne(s.productVariant.productId, productId))
          : eq(s.productVariant.sku, sku)
      )
    if (bySku) throw new AppError(AppError.Types.CONFLICT, `Ya hay un producto con el SKU "${sku}".`)
  }
}

/** Crea o actualiza un producto con su variante. Devuelve el id. */
export async function saveProduct(db: DbOrTx, id: string | null, input: ProductInput): Promise<string> {
  const data = readInput(input)
  await ensureUnique(db, data.product.handle, data.variant.sku, id)
  const categoryIds = input.categoryIds.length
    ? (
        await db
          .select({ id: s.category.id })
          .from(s.category)
          .where(inArray(s.category.id, input.categoryIds.slice(0, 10)))
      ).map((c) => c.id)
    : []
  return db.transaction(async (tx) => {
    let productId = id
    if (productId) {
      const updated = await tx
        .update(s.product)
        .set(data.product)
        .where(eq(s.product.id, productId))
        .returning({ id: s.product.id })
      if (!updated.length) throw new AppError(AppError.Types.NOT_FOUND, "No encontramos ese producto.")
      const [variant] = await tx
        .select({ id: s.productVariant.id })
        .from(s.productVariant)
        .where(eq(s.productVariant.productId, productId))
        .orderBy(asc(s.productVariant.sortOrder))
        .limit(1)
      if (variant) {
        await tx
          .update(s.productVariant)
          .set({ ...data.variant, title: data.product.title })
          .where(eq(s.productVariant.id, variant.id))
      } else {
        await tx
          .insert(s.productVariant)
          .values({ id: newId("variant"), productId, title: data.product.title, ...data.variant })
      }
    } else {
      productId = newId("prod")
      await tx.insert(s.product).values({ id: productId, ...data.product })
      await tx
        .insert(s.productVariant)
        .values({ id: newId("variant"), productId, title: data.product.title, ...data.variant })
    }
    await tx.delete(s.productCategory).where(eq(s.productCategory.productId, productId))
    if (categoryIds.length)
      await tx
        .insert(s.productCategory)
        .values(categoryIds.map((categoryId) => ({ productId: productId!, categoryId })))
    return productId
  })
}

/**
 * Borra un producto. Si ya se vendio (esta en pedidos) no se borra: se pasa a
 * borrador, asi los pedidos viejos siguen mostrando que se compro.
 */
export async function deleteProduct(db: DbOrTx, id: string): Promise<"deleted" | "drafted"> {
  const [sold] = await db.select({ id: s.orderItem.id }).from(s.orderItem).where(eq(s.orderItem.productId, id)).limit(1)
  if (sold) {
    await db.update(s.product).set({ status: "draft" }).where(eq(s.product.id, id))
    return "drafted"
  }
  const variants = await db
    .select({ id: s.productVariant.id })
    .from(s.productVariant)
    .where(eq(s.productVariant.productId, id))
  const ids = variants.map((v) => v.id)
  await db.transaction(async (tx) => {
    if (ids.length) {
      await tx.delete(s.stockLevel).where(inArray(s.stockLevel.variantId, ids))
      await tx.delete(s.cartItem).where(inArray(s.cartItem.variantId, ids))
      await tx.update(s.giftBoxSize).set({ variantId: null }).where(inArray(s.giftBoxSize.variantId, ids))
    }
    await tx.delete(s.product).where(eq(s.product.id, id))
  })
  return "deleted"
}

const MAX_IMAGES = 12

/** Agrega una foto (ya guardada en Storage). La primera pasa a ser la portada. */
export async function addProductImage(db: DbOrTx, productId: string, url: string) {
  const images = await db
    .select({ id: s.productImage.id })
    .from(s.productImage)
    .where(eq(s.productImage.productId, productId))
  if (images.length >= MAX_IMAGES)
    throw new AppError(AppError.Types.INVALID_DATA, `Un producto puede tener hasta ${MAX_IMAGES} fotos.`)
  await db.insert(s.productImage).values({ id: newId("pimg"), productId, url, sortOrder: images.length })
  await db
    .update(s.product)
    .set({ thumbnail: sql`coalesce(${s.product.thumbnail}, ${url})` })
    .where(eq(s.product.id, productId))
}

export async function removeProductImage(db: DbOrTx, productId: string, imageId: string) {
  await db.delete(s.productImage).where(and(eq(s.productImage.id, imageId), eq(s.productImage.productId, productId)))
  await refreshThumbnail(db, productId)
}

/** Pone una foto primera (portada). */
export async function makeCover(db: DbOrTx, productId: string, imageId: string) {
  const images = await db
    .select()
    .from(s.productImage)
    .where(eq(s.productImage.productId, productId))
    .orderBy(asc(s.productImage.sortOrder))
  const ordered = [...images.filter((i) => i.id === imageId), ...images.filter((i) => i.id !== imageId)]
  for (let i = 0; i < ordered.length; i++) {
    await db.update(s.productImage).set({ sortOrder: i }).where(eq(s.productImage.id, ordered[i].id))
  }
  await refreshThumbnail(db, productId)
}

async function refreshThumbnail(db: DbOrTx, productId: string) {
  const [first] = await db
    .select({ url: s.productImage.url })
    .from(s.productImage)
    .where(eq(s.productImage.productId, productId))
    .orderBy(asc(s.productImage.sortOrder))
    .limit(1)
  await db
    .update(s.product)
    .set({ thumbnail: first?.url ?? null })
    .where(eq(s.product.id, productId))
}

// ---------------------------------------------------------------- categorias y colecciones

export async function listCategories(db: DbOrTx) {
  return db.select().from(s.category).orderBy(asc(s.category.sortOrder), asc(s.category.name))
}

export async function listCollections(db: DbOrTx) {
  return db.select().from(s.collection).orderBy(asc(s.collection.title))
}

export async function saveCategory(
  db: DbOrTx,
  id: string | null,
  input: { name: string; description?: string; sortOrder?: number; isActive: boolean }
) {
  const name = clip(input.name, 80)
  if (!name) throw new AppError(AppError.Types.INVALID_DATA, "Escribí el nombre de la categoría.")
  const handle = slugify(name)
  const [dup] = await db
    .select({ id: s.category.id })
    .from(s.category)
    .where(id ? and(eq(s.category.handle, handle), ne(s.category.id, id)) : eq(s.category.handle, handle))
  if (dup) throw new AppError(AppError.Types.CONFLICT, "Ya hay una categoría con ese nombre.")
  const values = {
    name,
    handle,
    description: clip(input.description, 300) || null,
    sortOrder: Number.isInteger(input.sortOrder) ? input.sortOrder! : 0,
    isActive: input.isActive,
  }
  if (id) await db.update(s.category).set(values).where(eq(s.category.id, id))
  else await db.insert(s.category).values({ id: newId("pcat"), ...values })
}

export async function deleteCategory(db: DbOrTx, id: string) {
  await db.delete(s.category).where(eq(s.category.id, id))
}

export async function saveCollection(db: DbOrTx, id: string | null, input: { title: string }) {
  const title = clip(input.title, 80)
  if (!title) throw new AppError(AppError.Types.INVALID_DATA, "Escribí el nombre de la colección.")
  const handle = slugify(title)
  const [dup] = await db
    .select({ id: s.collection.id })
    .from(s.collection)
    .where(id ? and(eq(s.collection.handle, handle), ne(s.collection.id, id)) : eq(s.collection.handle, handle))
  if (dup) throw new AppError(AppError.Types.CONFLICT, "Ya hay una colección con ese nombre.")
  if (id) await db.update(s.collection).set({ title, handle }).where(eq(s.collection.id, id))
  else await db.insert(s.collection).values({ id: newId("pcol"), title, handle })
}

export async function deleteCollection(db: DbOrTx, id: string) {
  await db.delete(s.collection).where(eq(s.collection.id, id))
}
