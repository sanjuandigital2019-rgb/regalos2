import { Modules } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

export type CreatePointFulfillmentSetInput = {
  point_name: string
  country_code: string
}

/**
 * Crea el conjunto de envios del punto con su zona de servicio. Cada punto
 * tiene el suyo para que Medusa reserve el stock en el punto que despacha.
 */
export const createPointFulfillmentSetStep = createStep(
  "create-point-fulfillment-set",
  async (input: CreatePointFulfillmentSetInput, { container }) => {
    const fulfillmentService = container.resolve(Modules.FULFILLMENT)
    const set = await fulfillmentService.createFulfillmentSets({
      name: `Entregas desde ${input.point_name}`,
      type: "shipping",
      service_zones: [
        {
          name: `Zona de ${input.point_name}`,
          geo_zones: [{ country_code: input.country_code.toLowerCase(), type: "country" }],
        },
      ],
    })
    return new StepResponse(
      { fulfillment_set_id: set.id, service_zone_id: set.service_zones[0].id },
      set.id
    )
  },
  async (setId, { container }) => {
    if (!setId) {
      return
    }
    const fulfillmentService = container.resolve(Modules.FULFILLMENT)
    await fulfillmentService.deleteFulfillmentSets(setId)
  }
)
