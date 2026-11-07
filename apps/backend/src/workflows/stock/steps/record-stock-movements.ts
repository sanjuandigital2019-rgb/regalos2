import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { PARTNER_MODULE } from "../../../modules/partner"
import PartnerModuleService from "../../../modules/partner/service"
import { StockMovementKind } from "../../../modules/partner/stock"

export type MovementInput = {
  inventory_item_id: string
  stock_location_id: string
  kind: StockMovementKind
  quantity_delta: number
  quantity_after: number
  reference?: string | null
  note?: string | null
  actor_id?: string | null
}

export const recordStockMovementsStep = createStep(
  "record-stock-movements",
  async (movements: MovementInput[], { container }) => {
    const partnerService: PartnerModuleService = container.resolve(PARTNER_MODULE)
    const created = await partnerService.createStockMovements(movements)
    return new StepResponse(created, created.map((m) => m.id))
  },
  async (ids, { container }) => {
    if (!ids?.length) {
      return
    }
    const partnerService: PartnerModuleService = container.resolve(PARTNER_MODULE)
    await partnerService.deleteStockMovements(ids)
  }
)
