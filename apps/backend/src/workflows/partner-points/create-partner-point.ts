import { LinkDefinition } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import {
  createRemoteLinkStep,
  createShippingOptionsWorkflow,
  createStockLocationsWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
} from "@medusajs/medusa/core-flows"
import { PARTNER_MODULE } from "../../modules/partner"
import { createPartnerPointStep } from "./steps/create-partner-point"
import { createPointFulfillmentSetStep } from "./steps/create-point-fulfillment-set"
import { getPointShippingContextStep } from "./steps/get-shipping-context"
import { CreatePartnerPointInput } from "./types"

/**
 * Da de alta un punto aliado listo para operar: crea su stock location, sus
 * datos operativos, su zona y opcion de envio, y lo suma al canal de venta.
 */
export const createPartnerPointWorkflow = createWorkflow(
  "create-partner-point",
  (input: CreatePartnerPointInput) => {
    const locationInput = transform({ input }, ({ input }) => ({
      locations: [
        {
          name: input.name,
          address: {
            address_1: input.address.address_1,
            city: input.address.city,
            province: input.address.province ?? undefined,
            postal_code: input.address.postal_code ?? undefined,
            country_code: (input.address.country_code ?? "AR").toUpperCase(),
          },
        },
      ],
    }))
    const locations = createStockLocationsWorkflow.runAsStep({ input: locationInput })
    const location = transform({ locations }, ({ locations }) => locations[0])

    const pointInput = transform({ input }, ({ input }) => {
      const { address: _address, ...data } = input
      return data
    })
    const point = createPartnerPointStep(pointInput)

    const fulfillment = createPointFulfillmentSetStep(
      transform({ input }, ({ input }) => ({
        point_name: input.name,
        country_code: input.address.country_code ?? "AR",
      }))
    )

    createRemoteLinkStep(
      transform({ point, location, fulfillment }, ({ point, location, fulfillment }): LinkDefinition[] => [
        {
          [PARTNER_MODULE]: { partner_point_id: point.id },
          [Modules.STOCK_LOCATION]: { stock_location_id: location.id },
        },
        {
          [Modules.STOCK_LOCATION]: { stock_location_id: location.id },
          [Modules.FULFILLMENT]: { fulfillment_provider_id: "manual_manual" },
        },
        {
          [Modules.STOCK_LOCATION]: { stock_location_id: location.id },
          [Modules.FULFILLMENT]: { fulfillment_set_id: fulfillment.fulfillment_set_id },
        },
      ])
    )

    const context = getPointShippingContextStep()

    const shippingOptions = transform(
      { input, fulfillment, context },
      ({ input, fulfillment, context }) => [
        {
          name: `Envío a domicilio (${input.name})`,
          price_type: "flat" as const,
          provider_id: "manual_manual",
          service_zone_id: fulfillment.service_zone_id,
          shipping_profile_id: context.shipping_profile_id,
          type: {
            label: "Envío a domicilio",
            description: "Entrega en la franja elegida.",
            code: "envio-a-domicilio",
          },
          prices: [
            { currency_code: context.currency_code, amount: context.placeholder_amount },
            ...context.region_ids.map((region_id) => ({
              region_id,
              amount: context.placeholder_amount,
            })),
          ],
          rules: [
            { attribute: "enabled_in_store", value: "true", operator: "eq" as const },
            { attribute: "is_return", value: "false", operator: "eq" as const },
          ],
        },
      ]
    )
    createShippingOptionsWorkflow.runAsStep({ input: shippingOptions })

    linkSalesChannelsToStockLocationWorkflow.runAsStep({
      input: transform({ location, context }, ({ location, context }) => ({
        id: location.id,
        add: context.sales_channel_ids,
      })),
    })

    const result = transform({ point, location }, ({ point, location }) => ({
      ...point,
      stock_location: location,
    }))
    return new WorkflowResponse(result)
  }
)
