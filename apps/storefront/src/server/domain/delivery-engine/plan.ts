import { allocate, AllocationOptions } from "./allocation"
import { quoteDelivery } from "./quote"
import { addDays, toMinutes } from "./time"
import { AllocationResult, DeliveryRequest, PointCandidate, Quote, RateConfig } from "./types"

export type DeliveryPlan = {
  allocation: AllocationResult
  quote: Quote | null
}

/** Asigna punto(s) y cotiza el envio en un solo paso. */
export function planDelivery(
  points: PointCandidate[],
  request: DeliveryRequest,
  rate: RateConfig,
  options: AllocationOptions = {}
): DeliveryPlan {
  const allocation = allocate(points, request, rate, options)
  const quote = allocation.ok
    ? quoteDelivery(rate, allocation.assignments, request.date, request.window.starts_at)
    : null
  return { allocation, quote }
}

export type WindowOption = { starts_at: string; ends_at: string }

/**
 * Busca la proxima franja con entrega posible, empezando por las franjas
 * posteriores del mismo dia. `pointsFor` devuelve los puntos con la ocupacion
 * de esa fecha y franja (el llamador los trae de la base antes de invocar).
 */
export function findNextWindow(
  pointsFor: (date: string, window: WindowOption) => PointCandidate[],
  request: DeliveryRequest,
  rate: RateConfig,
  windows: WindowOption[],
  options: AllocationOptions & { daysAhead?: number } = {}
): ({ date: string; window: WindowOption } & DeliveryPlan) | null {
  const daysAhead = options.daysAhead ?? 3
  const ordered = [...windows].sort((a, b) => toMinutes(a.starts_at) - toMinutes(b.starts_at))
  const requestedStart = toMinutes(request.window.starts_at)

  for (let offset = 0; offset <= daysAhead; offset++) {
    const date = addDays(request.date, offset)
    for (const window of ordered) {
      if (offset === 0 && toMinutes(window.starts_at) <= requestedStart) {
        continue
      }
      const candidate = { ...request, date, window }
      const plan = planDelivery(pointsFor(date, window), candidate, rate, options)
      if (plan.allocation.ok) {
        return { date, window, ...plan }
      }
    }
  }
  return null
}
