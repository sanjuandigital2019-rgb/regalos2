import { Modules } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { listThresholds } from "../../../lib/stock"
import {
  available,
  crossedBelowMinimum,
  LevelSnapshot,
  resolveThreshold,
} from "../../../modules/partner/stock"
import { StockContext } from "./load-stock-context"

/**
 * Avisa en la campana del admin cuando un item pasa a estar por debajo de su
 * minimo en un punto. Un aviso por punto, con todos los items afectados.
 */
export const notifyLowStockStep = createStep(
  "notify-low-stock",
  async (input: { context: StockContext; after: LevelSnapshot[] }, { container }) => {
    const thresholds = await listThresholds(container)
    const byLocation = new Map<string, string[]>()

    for (const level of input.after) {
      const threshold = resolveThreshold(thresholds, level.inventory_item_id, level.location_id)
      if (!threshold) {
        continue
      }
      const before = input.context.levels.find(
        (l) => l.inventory_item_id === level.inventory_item_id && l.location_id === level.location_id
      )
      const qtyBefore = before ? available(before) : 0
      const qtyAfter = available(level)
      if (crossedBelowMinimum(qtyBefore, qtyAfter, threshold.min_quantity)) {
        const label = input.context.item_labels[level.inventory_item_id] ?? level.inventory_item_id
        const lines = byLocation.get(level.location_id) ?? []
        lines.push(`${label}: quedan ${qtyAfter} (mínimo ${threshold.min_quantity})`)
        byLocation.set(level.location_id, lines)
      }
    }

    if (!byLocation.size) {
      return new StepResponse(0)
    }
    const notificationService = container.resolve(Modules.NOTIFICATION)
    await notificationService.createNotifications(
      [...byLocation].map(([locationId, lines]) => {
        const name = input.context.locations.find((l) => l.id === locationId)?.name ?? locationId
        return {
          to: "",
          channel: "feed",
          template: "admin-ui",
          data: {
            title: `Stock bajo en ${name}`,
            description: `${lines.join(". ")}. Revisalo en Stock > Reposición.`,
          },
        }
      })
    )
    return new StepResponse(byLocation.size)
  }
)
