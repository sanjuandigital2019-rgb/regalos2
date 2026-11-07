import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { WindowOption } from "../../modules/delivery/engine"
import { loadDeliveryContextStep } from "./steps/load-delivery-context"
import { planDeliveryStep } from "./steps/plan-delivery"

export type QuoteDeliveryWorkflowInput = {
  items: { variant_id: string; quantity: number }[]
  destination: { latitude: number; longitude: number }
  date: string
  window: WindowOption
  now?: { date: string; time: string }
  allow_split?: boolean
  days_ahead?: number
}

/**
 * Cotiza un envio: elige el punto aliado y calcula el costo con los datos
 * actuales de stock, horarios, ocupacion y tarifa. No reserva nada.
 */
export const quoteDeliveryWorkflow = createWorkflow(
  "quote-delivery",
  (input: QuoteDeliveryWorkflowInput) => {
    const daysAhead = transform({ input }, ({ input }) => input.days_ahead ?? 3)

    const context = loadDeliveryContextStep({
      items: input.items,
      date: input.date,
      days_ahead: daysAhead,
    })

    const planInput = transform({ input, context, daysAhead }, ({ input, context, daysAhead }) => ({
      context,
      destination: input.destination,
      date: input.date,
      window: input.window,
      now: input.now,
      allow_split: input.allow_split ?? false,
      days_ahead: daysAhead,
    }))

    const result = planDeliveryStep(planInput)
    return new WorkflowResponse(result)
  }
)
