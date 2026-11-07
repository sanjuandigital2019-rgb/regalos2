import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { PARTNER_MODULE } from "../modules/partner"
import PartnerModuleService from "../modules/partner/service"
import {
  available,
  computeReplenishment,
  LevelSnapshot,
  resolveThreshold,
  Threshold,
} from "../modules/partner/stock"

export type StockLocationSummary = {
  id: string
  name: string
  partner_point_id: string
  is_active: boolean
}

export type StockItemSummary = {
  id: string
  sku: string | null
  title: string
  product_id: string | null
  thumbnail: string | null
}

/** Puntos aliados con su stock location, en orden alfabetico. */
export async function listPointLocations(container: MedusaContainer): Promise<StockLocationSummary[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "partner_point",
    fields: ["id", "name", "is_active", "stock_location.id", "stock_location.name"],
  })
  return data
    .filter((p) => p.stock_location?.id)
    .map((p) => ({
      id: p.stock_location!.id,
      name: p.stock_location!.name ?? p.name,
      partner_point_id: p.id,
      is_active: p.is_active,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "es"))
}

/** Items de inventario con nombre legible (producto y variante) y sus niveles. */
export async function listStockItems(
  container: MedusaContainer,
  filters: { ids?: string[] } = {}
): Promise<{ items: StockItemSummary[]; levels: LevelSnapshot[] }> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "inventory_item",
    fields: [
      "id",
      "sku",
      "title",
      "location_levels.location_id",
      "location_levels.stocked_quantity",
      "location_levels.reserved_quantity",
      "variants.title",
      "variants.product.id",
      "variants.product.title",
      "variants.product.thumbnail",
    ],
    ...(filters.ids ? { filters: { id: filters.ids } } : {}),
  })

  const items: StockItemSummary[] = []
  const levels: LevelSnapshot[] = []
  for (const item of data) {
    const variant = item.variants?.find(Boolean)
    const product = variant?.product
    const variantTitle =
      variant?.title && product?.title && variant.title !== product.title ? ` · ${variant.title}` : ""
    items.push({
      id: item.id,
      sku: item.sku ?? null,
      title: product?.title ? `${product.title}${variantTitle}` : item.title ?? item.sku ?? item.id,
      product_id: product?.id ?? null,
      thumbnail: product?.thumbnail ?? null,
    })
    for (const level of item.location_levels ?? []) {
      if (!level) {
        continue
      }
      levels.push({
        inventory_item_id: item.id,
        location_id: level.location_id,
        stocked_quantity: Number(level.stocked_quantity),
        reserved_quantity: Number(level.reserved_quantity),
      })
    }
  }
  items.sort((a, b) => a.title.localeCompare(b.title, "es"))
  return { items, levels }
}

export async function listThresholds(container: MedusaContainer): Promise<Threshold[]> {
  const partnerService: PartnerModuleService = container.resolve(PARTNER_MODULE)
  const rows = await partnerService.listStockThresholds({}, { take: null })
  return rows.map((t) => ({
    inventory_item_id: t.inventory_item_id,
    location_id: t.stock_location_id,
    min_quantity: t.min_quantity,
    target_quantity: t.target_quantity,
  }))
}

/** Vista general: stock de cada item en cada punto, con umbrales y alertas. */
export async function loadStockOverview(container: MedusaContainer) {
  const [locations, { items, levels }, thresholds] = await Promise.all([
    listPointLocations(container),
    listStockItems(container),
    listThresholds(container),
  ])

  const rows = items.map((item) => ({
    ...item,
    default_threshold:
      thresholds.find((t) => t.inventory_item_id === item.id && t.location_id === null) ?? null,
    levels: Object.fromEntries(
      locations.map((loc) => {
        const level = levels.find((l) => l.inventory_item_id === item.id && l.location_id === loc.id)
        const threshold = resolveThreshold(thresholds, item.id, loc.id)
        const qty = level ? available(level) : 0
        return [
          loc.id,
          {
            stocked: level?.stocked_quantity ?? 0,
            reserved: level?.reserved_quantity ?? 0,
            available: qty,
            min_quantity: threshold?.min_quantity ?? null,
            target_quantity: threshold?.target_quantity ?? null,
            low: !!threshold && threshold.min_quantity > 0 && qty < threshold.min_quantity,
          },
        ]
      })
    ),
  }))
  return { locations, items: rows }
}

/** Lo que hay que reponer, con nombres listos para mostrar. */
export async function loadReplenishment(container: MedusaContainer) {
  const [locations, { items, levels }, thresholds] = await Promise.all([
    listPointLocations(container),
    listStockItems(container),
    listThresholds(container),
  ])
  const activeIds = locations.filter((l) => l.is_active).map((l) => l.id)
  return computeReplenishment(levels, thresholds, activeIds).map((line) => {
    const item = items.find((i) => i.id === line.inventory_item_id)
    return {
      ...line,
      title: item?.title ?? line.inventory_item_id,
      sku: item?.sku ?? null,
      location_name: locations.find((l) => l.id === line.location_id)?.name ?? line.location_id,
    }
  })
}
