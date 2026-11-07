import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { PARTNER_MODULE } from "../../../modules/partner"
import PartnerModuleService from "../../../modules/partner/service"
import { CreatePartnerPointInput } from "../types"

export type CreatePartnerPointStepInput = Omit<CreatePartnerPointInput, "address">

export const createPartnerPointStep = createStep(
  "create-partner-point",
  async (input: CreatePartnerPointStepInput, { container }) => {
    const partnerService: PartnerModuleService = container.resolve(PARTNER_MODULE)
    const { opening_hours, ...data } = input

    const point = await partnerService.createPartnerPoints(data)
    if (opening_hours.length) {
      await partnerService.createOpeningHours(
        opening_hours.map((h) => ({ ...h, partner_point_id: point.id }))
      )
    }
    return new StepResponse(point, point.id)
  },
  async (pointId, { container }) => {
    if (!pointId) {
      return
    }
    const partnerService: PartnerModuleService = container.resolve(PARTNER_MODULE)
    await partnerService.deletePartnerPoints(pointId)
  }
)
