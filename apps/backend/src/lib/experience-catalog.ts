import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { GIFTING_MODULE } from "../modules/gifting"
import { readXp, XpData } from "../modules/gifting/experience"
import GiftingModuleService from "../modules/gifting/service"
import { BoxSizeInfo, loadBoxSizes, loadVariants } from "./gift-box"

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
export async function loadExperienceCatalog(container: MedusaContainer, currency = "ars"): Promise<ExperienceCatalog> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const gifting: GiftingModuleService = container.resolve(GIFTING_MODULE)

  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "title", "thumbnail", "metadata", "variants.id"],
    filters: { status: "published" },
  })

  const candidates = products
    .map((p) => {
      const meta = (p.metadata ?? {}) as Record<string, unknown>
      return { product: p, kind: meta.gift_kind as string | undefined, xp: readXp(meta, p.title) }
    })
    .filter((c) => c.product.variants?.[0]?.id)
  const variantIds = candidates.map((c) => c.product.variants![0]!.id)
  const variants = await loadVariants(container, variantIds, currency)

  const gifts: XpGift[] = []
  let card: ExperienceCatalog["card"] = null
  for (const { product, kind, xp } of candidates) {
    const variant = variants.get(product.variants![0]!.id)
    if (!variant || variant.price === null) continue
    if (kind === "card" && !card && variant.available > 0) {
      card = { variant_id: variant.id, title: product.title, price: variant.price }
    }
    if ((kind ?? "product") !== "product" || !xp) continue
    gifts.push({
      ...xp,
      handle: product.handle,
      title: product.title,
      variant_id: variant.id,
      price: variant.price,
      thumbnail: product.thumbnail ?? null,
      available: Math.min(variant.available, 99),
    })
  }

  const boxSizes = await loadBoxSizes(container, currency)
  const sizeCodes = new Set(boxSizes.map((s) => s.code))
  const inStock = new Set(gifts.filter((g) => g.available > 0).map((g) => g.handle))
  const combos = (await gifting.listGiftBundles({ is_active: true }, { order: { sort_order: "ASC" } }))
    .map((c) => ({
      code: c.code,
      name: c.name,
      audience: c.audience,
      description: c.description ?? null,
      badge: c.badge ?? null,
      box_size_code: c.box_size_code,
      finish: c.finish,
      items: (Array.isArray(c.items) ? c.items : []) as string[],
    }))
    // Solo los que hoy se pueden armar
    .filter((c) => sizeCodes.has(c.box_size_code) && c.items.length && c.items.every((h) => inStock.has(h)))

  return { currency_code: currency, gifts, combos, box_sizes: boxSizes, card }
}
