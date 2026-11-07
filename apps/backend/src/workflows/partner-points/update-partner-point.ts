import {
  createWorkflow,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { updateStockLocationsWorkflow, useQueryGraphStep } from "@medusajs/medusa/core-flows"
import { updatePartnerPointStep } from "./steps/update-partner-point"
import { UpdatePartnerPointInput } from "./types"

/**
 * Edita un punto aliado. El nombre y la direccion tambien se actualizan en
 * su stock location; los horarios se reemplazan completos si se envian.
 */
export const updatePartnerPointWorkflow = createWorkflow(
  "update-partner-point",
  (input: UpdatePartnerPointInput) => {
    const { data: points } = useQueryGraphStep({
      entity: "partner_point",
      fields: ["id", "stock_location.id"],
      filters: { id: input.id },
      options: { throwIfKeyNotFound: true },
    })

    const pointInput = transform({ input }, ({ input }) => {
      const { address: _address, ...data } = input
      return data
    })
    const point = updatePartnerPointStep(pointInput)

    when({ input, points }, ({ input, points }) => {
      return !!(input.name || input.address) && !!points[0]?.stock_location?.id
    }).then(() => {
      const locationUpdate = transform({ input, points }, ({ input, points }) => ({
        selector: { id: points[0].stock_location!.id },
        update: {
          ...(input.name ? { name: input.name } : {}),
          ...(input.address
            ? {
                address: {
                  address_1: input.address.address_1,
                  city: input.address.city,
                  province: input.address.province ?? undefined,
                  postal_code: input.address.postal_code ?? undefined,
                  country_code: (input.address.country_code ?? "AR").toUpperCase(),
                },
              }
            : {}),
        },
      }))
      updateStockLocationsWorkflow.runAsStep({ input: locationUpdate })
    })

    return new WorkflowResponse(point)
  }
)
