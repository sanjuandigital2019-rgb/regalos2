import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, QueryContext } from "@medusajs/framework/utils"
import { GIFTING_MODULE } from "../modules/gifting"
import GiftingModuleService from "../modules/gifting/service"
import { BoxLine, BoxLineKind, BoxRules, BoxValidation, validateBox } from "../modules/gifting/engine/box"
import { listPointLocations } from "./stock"

export type BoxRequest = {
  size_code: string
  lines: { variant_id: string; quantity: number }[]
  message?: string | null
  currency_code?: string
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

async function defaultCurrency(container: MedusaContainer): Promise<string> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "store",
    fields: ["supported_currencies.currency_code", "supported_currencies.is_default"],
  })
  return data[0]?.supported_currencies?.find((c) => c?.is_default)?.currency_code ?? "ars"
}

type PricedVariant = {
  id: string
  title: string
  price: number | null
  gift_kind: string | null
  thumbnail: string | null
  available: number
}

/** Precio, tipo y stock disponible (suma de los puntos activos) de cada variante. */
export async function loadVariants(
  container: MedusaContainer,
  variantIds: string[],
  currency: string
): Promise<Map<string, PricedVariant>> {
  if (!variantIds.length) {
    return new Map()
  }
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const activeLocations = new Set(
    (await listPointLocations(container)).filter((l) => l.is_active).map((l) => l.id)
  )
  const { data } = await query.graph({
    entity: "product_variant",
    fields: [
      "id",
      "title",
      "manage_inventory",
      "allow_backorder",
      "calculated_price.*",
      "product.title",
      "product.thumbnail",
      "product.metadata",
      "inventory_items.required_quantity",
      "inventory_items.inventory.location_levels.location_id",
      "inventory_items.inventory.location_levels.stocked_quantity",
      "inventory_items.inventory.location_levels.reserved_quantity",
    ],
    filters: { id: variantIds },
    context: { calculated_price: QueryContext({ currency_code: currency }) },
  })

  const result = new Map<string, PricedVariant>()
  for (const v of data) {
    let available = Number.POSITIVE_INFINITY
    if (v.manage_inventory && !v.allow_backorder) {
      for (const link of v.inventory_items ?? []) {
        const levels = (link?.inventory?.location_levels ?? []).filter(
          (l) => l && activeLocations.has(l.location_id)
        )
        const total = levels.reduce(
          (acc, l) => acc + Math.max(0, Number(l!.stocked_quantity) - Number(l!.reserved_quantity)),
          0
        )
        available = Math.min(available, Math.floor(total / (link?.required_quantity ?? 1)))
      }
    }
    result.set(v.id, {
      id: v.id,
      title: v.product?.title ?? v.title,
      price: (v as unknown as { calculated_price?: { calculated_amount?: number | null } }).calculated_price?.calculated_amount ?? null,
      gift_kind: (v.product?.metadata?.gift_kind as string | undefined) ?? null,
      thumbnail: v.product?.thumbnail ?? null,
      available: Number.isFinite(available) ? available : Number.MAX_SAFE_INTEGER,
    })
  }
  return result
}

export async function loadBoxSizes(container: MedusaContainer, currency?: string): Promise<BoxSizeInfo[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const cur = currency ?? (await defaultCurrency(container))
  const { data } = await query.graph({
    entity: "gift_box_size",
    fields: ["id", "code", "name", "description", "max_items", "max_extras", "max_message_length", "is_active", "sort_order", "product_variant.id"],
    filters: { is_active: true },
  })
  const variantIds = data.map((s) => s.product_variant?.id).filter(Boolean) as string[]
  const variants = await loadVariants(container, variantIds, cur)
  return data
    .filter((s) => s.product_variant?.id)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((s) => ({
      id: s.id,
      code: s.code,
      name: s.name,
      description: s.description ?? null,
      max_items: s.max_items,
      max_extras: s.max_extras,
      max_message_length: s.max_message_length,
      box_variant_id: s.product_variant!.id,
      box_price: variants.get(s.product_variant!.id)?.price ?? 0,
    }))
}

/** Valida una caja y la precia con los precios y el stock reales del catalogo. */
export async function quoteBox(container: MedusaContainer, request: BoxRequest): Promise<BoxQuote> {
  const currency = request.currency_code ?? (await defaultCurrency(container))
  const sizes = await loadBoxSizes(container, currency)
  const size = sizes.find((s) => s.code === request.size_code)
  if (!size) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, `No existe el tamaño de caja "${request.size_code}".`)
  }

  const variants = await loadVariants(container, [...new Set(request.lines.map((l) => l.variant_id))], currency)
  const lines: BoxQuote["lines"] = []
  for (const line of request.lines) {
    const variant = variants.get(line.variant_id)
    if (!variant) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, `No existe la variante ${line.variant_id}.`)
    }
    const kind = KINDS.find((k) => k === variant.gift_kind)
    if (!kind) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `"${variant.title}" no se puede poner en una caja.`
      )
    }
    if (variant.price === null) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, `"${variant.title}" no tiene precio.`)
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

  const available = Object.fromEntries([...variants].map(([id, v]) => [id, v.available]))
  const validation = validateBox({ size, lines, message: request.message }, available)
  return { ...validation, size, currency_code: currency, lines }
}

export type GiftingService = GiftingModuleService
export { GIFTING_MODULE }
