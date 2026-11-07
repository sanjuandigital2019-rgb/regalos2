import { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { loadReplenishment } from "../lib/stock"

/**
 * Todos los dias a las 9 (hora de Argentina) deja en la campana del admin un
 * resumen de lo que hay que reponer, si hay algo.
 */
export default async function lowStockSummaryJob(container: MedusaContainer) {
  const lines = await loadReplenishment(container)
  if (!lines.length) {
    return
  }
  const byPoint = new Map<string, number>()
  for (const line of lines) {
    byPoint.set(line.location_name, (byPoint.get(line.location_name) ?? 0) + 1)
  }
  const detail = [...byPoint].map(([name, n]) => `${name}: ${n}`).join(", ")

  const notificationService = container.resolve(Modules.NOTIFICATION)
  await notificationService.createNotifications({
    to: "",
    channel: "feed",
    template: "admin-ui",
    data: {
      title: `Reposición: ${lines.length} ${lines.length === 1 ? "producto" : "productos"} bajo el mínimo`,
      description: `${detail}. Detalle en Stock > Reposición.`,
    },
  })
}

export const config = {
  name: "low-stock-summary",
  // 12:00 UTC = 9:00 en Argentina
  schedule: "0 12 * * *",
}
