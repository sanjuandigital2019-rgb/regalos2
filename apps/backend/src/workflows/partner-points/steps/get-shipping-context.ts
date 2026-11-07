import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { DELIVERY_MODULE } from "../../../modules/delivery"
import DeliveryModuleService from "../../../modules/delivery/service"

export type PointShippingContext = {
  sales_channel_ids: string[]
  shipping_profile_id: string
  region_ids: string[]
  currency_code: string
  /** Precio provisorio de la opcion de envio: un envio tipico de 6 km */
  placeholder_amount: number
}

/** Datos de la tienda que necesita un punto nuevo para poder despachar. */
export const getPointShippingContextStep = createStep(
  "get-point-shipping-context",
  async (_: void, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const deliveryService: DeliveryModuleService = container.resolve(DELIVERY_MODULE)

    const { data: stores } = await query.graph({
      entity: "store",
      fields: ["default_sales_channel_id", "supported_currencies.currency_code", "supported_currencies.is_default"],
    })
    const store = stores[0]
    const currency =
      store?.supported_currencies?.find((c) => c?.is_default)?.currency_code ?? "ars"

    const { data: profiles } = await query.graph({
      entity: "shipping_profile",
      fields: ["id", "type"],
    })
    const profile = profiles.find((p) => p.type === "default") ?? profiles[0]
    if (!profile) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "No hay un perfil de envio configurado")
    }

    const { data: regions } = await query.graph({
      entity: "region",
      fields: ["id"],
      filters: { currency_code: currency },
    })

    const [rate] = await deliveryService.listDeliveryRates({ is_active: true }, { take: 1 })
    const placeholder = rate ? Number(rate.base_amount) + 6 * Number(rate.per_km_amount) : 0

    const context: PointShippingContext = {
      sales_channel_ids: store?.default_sales_channel_id ? [store.default_sales_channel_id] : [],
      shipping_profile_id: profile.id,
      region_ids: regions.map((r) => r.id),
      currency_code: currency,
      placeholder_amount: placeholder,
    }
    return new StepResponse(context)
  }
)
