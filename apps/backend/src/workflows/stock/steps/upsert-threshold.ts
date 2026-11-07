import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { PARTNER_MODULE } from "../../../modules/partner"
import PartnerModuleService from "../../../modules/partner/service"

export type UpsertThresholdInput = {
  inventory_item_id: string
  location_id: string | null
  min_quantity: number
  target_quantity: number
}

type Previous =
  | { action: "created"; id: string }
  | { action: "updated"; id: string; min_quantity: number; target_quantity: number }

export const upsertThresholdStep = createStep(
  "upsert-threshold",
  async (input: UpsertThresholdInput, { container }) => {
    const partnerService: PartnerModuleService = container.resolve(PARTNER_MODULE)
    const [existing] = await partnerService.listStockThresholds({
      inventory_item_id: input.inventory_item_id,
      stock_location_id: input.location_id,
    })
    const data = { min_quantity: input.min_quantity, target_quantity: input.target_quantity }
    if (existing) {
      const updated = await partnerService.updateStockThresholds({ id: existing.id, ...data })
      return new StepResponse(updated, {
        action: "updated",
        id: existing.id,
        min_quantity: existing.min_quantity,
        target_quantity: existing.target_quantity,
      } as Previous)
    }
    const created = await partnerService.createStockThresholds({
      inventory_item_id: input.inventory_item_id,
      stock_location_id: input.location_id,
      ...data,
    })
    return new StepResponse(created, { action: "created", id: created.id } as Previous)
  },
  async (previous, { container }) => {
    if (!previous) {
      return
    }
    const partnerService: PartnerModuleService = container.resolve(PARTNER_MODULE)
    if (previous.action === "created") {
      await partnerService.deleteStockThresholds(previous.id)
    } else {
      await partnerService.updateStockThresholds({
        id: previous.id,
        min_quantity: previous.min_quantity,
        target_quantity: previous.target_quantity,
      })
    }
  }
)
