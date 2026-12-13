import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  DeliveryPlan,
  findNextWindow,
  planDelivery,
  PointCandidate,
  WindowOption,
} from "../../../modules/delivery/engine"
import { DeliveryContext, occupancyKey } from "./load-delivery-context"

export type PlanDeliveryInput = {
  context: DeliveryContext
  destination: { latitude: number; longitude: number }
  date: string
  window: WindowOption
  now?: { date: string; time: string }
  allow_split: boolean
  days_ahead: number
}

export type QuoteDeliveryResult = DeliveryPlan & {
  /** Si la franja pedida no es posible, la proxima que si lo es */
  next_available: ({ date: string; window: WindowOption } & DeliveryPlan) | null
}

/** Planifica con el contexto ya cargado; si la franja no se puede, busca la proxima. */
export function planWithContext(input: PlanDeliveryInput): QuoteDeliveryResult {
  const { context } = input
  const pointsFor = (date: string, window: WindowOption): PointCandidate[] =>
    context.points.map((p) => ({
      ...p,
      orders_in_window: context.occupancy[occupancyKey(p.id, date, window.starts_at)] ?? 0,
    }))

  const request = {
    items: context.items,
    destination: input.destination,
    date: input.date,
    window: input.window,
    now: input.now,
  }
  const options = {
    allowSplit: input.allow_split,
    daysAhead: input.days_ahead,
  }

  const plan = planDelivery(pointsFor(input.date, input.window), request, context.rate, options)
  const nextAvailable = plan.allocation.ok
    ? null
    : findNextWindow(pointsFor, request, context.rate, context.windows, options)

  const result: QuoteDeliveryResult = {
    ...plan,
    next_available: nextAvailable,
  }
  return result
}

export const planDeliveryStep = createStep(
  "plan-delivery",
  async (input: PlanDeliveryInput) => new StepResponse(planWithContext(input))
)
