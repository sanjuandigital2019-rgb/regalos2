import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { PARTNER_MODULE } from "../../../modules/partner"
import PartnerModuleService from "../../../modules/partner/service"
import { OpeningHourInput, UpdatePartnerPointInput } from "../types"

const POINT_FIELDS = [
  "name",
  "latitude",
  "longitude",
  "prep_capacity_per_window",
  "prep_time_minutes",
  "contact_name",
  "contact_phone",
  "notes",
  "is_active",
] as const

type Snapshot = {
  id: string
  fields: Record<string, unknown>
  opening_hours: OpeningHourInput[] | null
}

async function replaceOpeningHours(
  service: PartnerModuleService,
  pointId: string,
  hours: OpeningHourInput[]
) {
  const current = await service.listOpeningHours({ partner_point_id: pointId }, { select: ["id"] })
  if (current.length) {
    await service.deleteOpeningHours(current.map((h) => h.id))
  }
  if (hours.length) {
    await service.createOpeningHours(hours.map((h) => ({ ...h, partner_point_id: pointId })))
  }
}

export const updatePartnerPointStep = createStep(
  "update-partner-point",
  async (input: Omit<UpdatePartnerPointInput, "address">, { container }) => {
    const partnerService: PartnerModuleService = container.resolve(PARTNER_MODULE)
    const previous = await partnerService.retrievePartnerPoint(input.id, {
      relations: ["opening_hours"],
    })

    const update: Record<string, unknown> = {}
    const before: Record<string, unknown> = {}
    for (const field of POINT_FIELDS) {
      if (input[field] !== undefined) {
        update[field] = input[field]
        before[field] = previous[field]
      }
    }
    if (Object.keys(update).length) {
      await partnerService.updatePartnerPoints({ id: input.id, ...update })
    }
    if (input.opening_hours) {
      await replaceOpeningHours(partnerService, input.id, input.opening_hours)
    }

    const snapshot: Snapshot = {
      id: input.id,
      fields: before,
      opening_hours: input.opening_hours
        ? previous.opening_hours.map((h) => ({
            weekday: h.weekday,
            opens_at: h.opens_at,
            closes_at: h.closes_at,
          }))
        : null,
    }
    const point = await partnerService.retrievePartnerPoint(input.id, {
      relations: ["opening_hours"],
    })
    return new StepResponse(point, snapshot)
  },
  async (snapshot, { container }) => {
    if (!snapshot) {
      return
    }
    const partnerService: PartnerModuleService = container.resolve(PARTNER_MODULE)
    if (Object.keys(snapshot.fields).length) {
      await partnerService.updatePartnerPoints({ id: snapshot.id, ...snapshot.fields })
    }
    if (snapshot.opening_hours) {
      await replaceOpeningHours(partnerService, snapshot.id, snapshot.opening_hours)
    }
  }
)
