import { medusaIntegrationTestRunner } from "@medusajs/test-utils"

import activateScheduledDeliveriesJob from "../../src/jobs/activate-scheduled-deliveries"
import { DELIVERY_MODULE } from "../../src/modules/delivery"
import { localNow } from "../../src/modules/delivery/engine/local-time"
import DeliveryModuleService from "../../src/modules/delivery/service"
import { addDays } from "../../src/lib/delivery-choice"

jest.setTimeout(180 * 1000)

medusaIntegrationTestRunner({
  inApp: true,
  env: {},
  testSuite: ({ getContainer }) => {
    it("los regalos programados pasan a la cola el dia de su entrega", async () => {
      const container = getContainer()
      const svc: DeliveryModuleService = container.resolve(DELIVERY_MODULE)
      const today = localNow().date
      const base = {
        order_id: "order_test",
        items: { lines: [] },
        status: "scheduled" as const,
        stock_location_id: "sloc_test",
        pickup_name: "Punto Centro",
        window_starts_at: "10:00",
        window_ends_at: "13:00",
        recipient_name: "Ana",
        address: {},
        currency_code: "ars",
        estimated_cost: 3900,
      }
      const [late, due, future] = await svc.createDeliveries([
        { ...base, scheduled_date: addDays(today, -1) },
        { ...base, scheduled_date: today },
        { ...base, scheduled_date: addDays(today, 1) },
      ])

      await activateScheduledDeliveriesJob(container)
      // Correrlo de nuevo no cambia nada ni duplica el historial
      await activateScheduledDeliveriesJob(container)

      const after = await svc.listDeliveries({ id: [late.id, due.id, future.id] }, { relations: ["events"] })
      const byId = Object.fromEntries(after.map((d) => [d.id, d]))
      expect(byId[late.id].status).toBe("received")
      expect(byId[due.id].status).toBe("received")
      expect(byId[future.id].status).toBe("scheduled")
      expect(byId[due.id].events.map((e) => e.note)).toEqual(["Llegó el día de la entrega"])
    })
  },
})
