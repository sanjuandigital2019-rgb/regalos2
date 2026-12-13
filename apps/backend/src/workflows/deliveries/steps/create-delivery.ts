import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { DELIVERY_MODULE } from "../../../modules/delivery"
import {
  buildDeliveryFromOrder,
  DEFAULT_ROAD_FACTOR,
  OrderForDelivery,
  PickupLocation,
} from "../../../modules/delivery/from-order"
import DeliveryModuleService from "../../../modules/delivery/service"
import { localNow } from "../../../modules/delivery/engine"
import { DeliveryStatus } from "../../../modules/delivery/types"

/**
 * Crea la ficha de entrega de un pedido: punto de retiro (el de la opcion de
 * envio elegida), destino, contenido y costo. Si ya existe, no la repite.
 */
export const createDeliveryForOrderStep = createStep(
  "create-delivery-for-order",
  async (input: { order_id: string }, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const deliveryService: DeliveryModuleService = container.resolve(DELIVERY_MODULE)

    const existing = await deliveryService.listDeliveries({ order_id: input.order_id }, { take: 1 })
    if (existing.length) {
      return new StepResponse(existing[0], null)
    }

    const {
      data: [order],
    } = await query.graph({
      entity: "order",
      fields: [
        "id",
        "display_id",
        "currency_code",
        "email",
        "metadata",
        "shipping_address.*",
        "shipping_methods.amount",
        "shipping_methods.data",
        "shipping_methods.shipping_option_id",
        "items.title",
        "items.product_title",
        "items.quantity",
        "items.detail.quantity",
        "items.metadata",
      ],
      filters: { id: input.order_id },
    })

    const optionId = order.shipping_methods?.[0]?.shipping_option_id
    let location: PickupLocation | null = null
    if (optionId) {
      const { data } = await query.graph({
        entity: "shipping_option",
        fields: ["service_zone.fulfillment_set.locations.id"],
        filters: { id: optionId },
      })
      const set = data[0]?.service_zone?.fulfillment_set as unknown as { locations?: { id: string }[] } | undefined
      const locationId = set?.locations?.[0]?.id
      if (locationId) {
        const stock = container.resolve(Modules.STOCK_LOCATION)
        const loc = await stock.retrieveStockLocation(locationId, { relations: ["address"] })
        // Coordenadas del punto aliado, para la distancia hasta el destino
        const { data: withPoint } = await query.graph({
          entity: "stock_location",
          fields: ["id", "partner_point.latitude", "partner_point.longitude"],
          filters: { id: loc.id },
        })
        const point = (withPoint[0] as { partner_point?: { latitude?: number; longitude?: number } | null } | undefined)
          ?.partner_point
        location = {
          id: loc.id,
          name: loc.name,
          address: [loc.address?.address_1, loc.address?.city].filter(Boolean).join(", ") || null,
          latitude: point?.latitude ?? null,
          longitude: point?.longitude ?? null,
        }
      }
    }
    location ??= { id: "sin_punto", name: "Sin punto asignado", address: null }

    const [rate] = await deliveryService.listDeliveryRates({ is_active: true }, { select: ["road_factor"], take: 1 })
    const data = buildDeliveryFromOrder(
      order as unknown as OrderForDelivery,
      location,
      localNow().date,
      rate?.road_factor ?? DEFAULT_ROAD_FACTOR
    )
    const created = await deliveryService.createDeliveries(data)
    await deliveryService.createDeliveryEvents({
      delivery_id: created.id,
      from_status: null,
      to_status: data.status,
      note: "Pedido confirmado",
    })
    return new StepResponse(created, created.id)
  },
  async (deliveryId, { container }) => {
    if (deliveryId) {
      const deliveryService: DeliveryModuleService = container.resolve(DELIVERY_MODULE)
      await deliveryService.deleteDeliveries(deliveryId)
    }
  }
)

export type { DeliveryStatus }
