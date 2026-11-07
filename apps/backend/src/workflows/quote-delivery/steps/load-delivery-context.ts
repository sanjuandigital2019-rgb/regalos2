import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { DELIVERY_MODULE } from "../../../modules/delivery"
import { addDays, PointCandidate, RateConfig, RequestedItem } from "../../../modules/delivery/engine"
import DeliveryModuleService from "../../../modules/delivery/service"

export type LoadDeliveryContextInput = {
  items: { variant_id: string; quantity: number }[]
  date: string
  days_ahead: number
}

/** Punto aliado sin ocupacion: se completa por fecha y franja en el paso siguiente. */
export type PointBase = Omit<PointCandidate, "orders_in_window">

export type DeliveryContext = {
  items: RequestedItem[]
  points: PointBase[]
  rate: RateConfig
  windows: { starts_at: string; ends_at: string }[]
  /** Entregas activas por "stock_location_id|fecha|inicio de franja" */
  occupancy: Record<string, number>
}

const ACTIVE_STATUSES = [
  "scheduled",
  "received",
  "preparing",
  "ready_for_pickup",
  "shipped",
  "delivered",
  "problem",
] as const

export const occupancyKey = (locationId: string, date: string, startsAt: string) =>
  `${locationId}|${date}|${startsAt}`

/**
 * Trae de la base todo lo que el motor logistico necesita: items de
 * inventario del pedido, puntos aliados con horarios y stock disponible,
 * ocupacion de las franjas, tarifa activa y feriados.
 */
export const loadDeliveryContextStep = createStep(
  "load-delivery-context",
  async (input: LoadDeliveryContextInput, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const deliveryService: DeliveryModuleService = container.resolve(DELIVERY_MODULE)

    const variantIds = [...new Set(input.items.map((i) => i.variant_id))]
    const { data: variants } = await query.graph({
      entity: "product_variant",
      fields: [
        "id",
        "manage_inventory",
        "inventory_items.inventory_item_id",
        "inventory_items.required_quantity",
      ],
      filters: { id: variantIds },
    })
    const missingVariant = variantIds.find((id) => !variants.some((v) => v.id === id))
    if (missingVariant) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `No existe la variante ${missingVariant}`
      )
    }

    // Una variante puede consumir varios items de inventario (por ejemplo, un kit)
    const items: RequestedItem[] = []
    for (const line of input.items) {
      const variant = variants.find((v) => v.id === line.variant_id)!
      if (!variant.manage_inventory) {
        continue
      }
      for (const link of variant.inventory_items ?? []) {
        if (!link) {
          continue
        }
        items.push({
          id: link.inventory_item_id,
          quantity: line.quantity * (link.required_quantity ?? 1),
        })
      }
    }

    const { data: partnerPoints } = await query.graph({
      entity: "partner_point",
      fields: [
        "id",
        "name",
        "latitude",
        "longitude",
        "prep_time_minutes",
        "prep_capacity_per_window",
        "is_active",
        "opening_hours.weekday",
        "opening_hours.opens_at",
        "opening_hours.closes_at",
        "stock_location.id",
      ],
    })

    const inventoryItemIds = [...new Set(items.map((i) => i.id))]
    const { data: levels } = inventoryItemIds.length
      ? await query.graph({
          entity: "inventory_level",
          fields: ["inventory_item_id", "location_id", "stocked_quantity", "reserved_quantity"],
          filters: { inventory_item_id: inventoryItemIds },
        })
      : { data: [] }

    const points: PointBase[] = partnerPoints
      .filter((p) => p.stock_location?.id)
      .map((p) => {
        const locationId = p.stock_location!.id
        const stock: Record<string, number> = {}
        for (const level of levels) {
          if (level.location_id === locationId) {
            stock[level.inventory_item_id] = Math.max(
              0,
              Number(level.stocked_quantity) - Number(level.reserved_quantity)
            )
          }
        }
        return {
          id: locationId,
          name: p.name,
          latitude: p.latitude,
          longitude: p.longitude,
          is_active: p.is_active,
          prep_time_minutes: p.prep_time_minutes,
          prep_capacity_per_window: p.prep_capacity_per_window,
          opening_hours: (p.opening_hours ?? []).filter(Boolean).map((h) => ({
            weekday: h!.weekday,
            opens_at: h!.opens_at,
            closes_at: h!.closes_at,
          })),
          stock,
        }
      })

    const dates = Array.from({ length: input.days_ahead + 1 }, (_, i) => addDays(input.date, i))
    const deliveries = await deliveryService.listDeliveries(
      { scheduled_date: dates, status: [...ACTIVE_STATUSES] },
      { select: ["stock_location_id", "scheduled_date", "window_starts_at"] }
    )
    const occupancy: Record<string, number> = {}
    for (const d of deliveries) {
      const key = occupancyKey(d.stock_location_id, d.scheduled_date, d.window_starts_at)
      occupancy[key] = (occupancy[key] ?? 0) + 1
    }

    const [rate] = await deliveryService.listDeliveryRates(
      { is_active: true },
      { relations: ["surcharges"], take: 1 }
    )
    if (!rate) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        "No hay una tarifa de envio activa configurada"
      )
    }
    const holidays = await deliveryService.listHolidays({}, { select: ["date"] })
    const windows = await deliveryService.listDeliveryWindows(
      { is_active: true },
      { order: { sort_order: "ASC" } }
    )

    const context: DeliveryContext = {
      items,
      points,
      occupancy,
      windows: windows.map((w) => ({ starts_at: w.starts_at, ends_at: w.ends_at })),
      rate: {
        currency_code: rate.currency_code,
        base_amount: Number(rate.base_amount),
        per_km_amount: Number(rate.per_km_amount),
        split_surcharge_amount: Number(rate.split_surcharge_amount),
        max_distance_km: rate.max_distance_km,
        road_factor: rate.road_factor,
        average_speed_kmh: rate.average_speed_kmh,
        demand_threshold: rate.demand_threshold,
        demand_factor: rate.demand_factor,
        round_to: rate.round_to,
        surcharges: rate.surcharges.map((s) => ({
          label: s.label,
          weekday: s.weekday,
          holidays_only: s.holidays_only,
          starts_at: s.starts_at,
          ends_at: s.ends_at,
          factor: s.factor,
        })),
        holidays: holidays.map((h) => h.date),
      },
    }
    return new StepResponse(context)
  }
)
