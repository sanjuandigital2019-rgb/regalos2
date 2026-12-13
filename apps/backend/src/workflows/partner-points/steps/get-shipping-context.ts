import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

export type PointShippingContext = {
  sales_channel_ids: string[]
  shipping_profile_id: string
  region_ids: string[]
  currency_code: string
}

/** Datos de la tienda que necesita un punto nuevo para poder despachar. */
export const getPointShippingContextStep = createStep(
  "get-point-shipping-context",
  async (_: void, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)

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

    const context: PointShippingContext = {
      sales_channel_ids: store?.default_sales_channel_id ? [store.default_sales_channel_id] : [],
      shipping_profile_id: profile.id,
      region_ids: regions.map((r) => r.id),
      currency_code: currency,
    }
    return new StepResponse(context)
  }
)
