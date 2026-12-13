import { MedusaError } from "@medusajs/framework/utils"
import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"

import { DELIVERY_MODULE } from "../../modules/delivery"
import DeliveryModuleService from "../../modules/delivery/service"
import { recordWorkflows } from "./records"

type Svc = DeliveryModuleService

const notAllowed = (message: string) => new MedusaError(MedusaError.Types.NOT_ALLOWED, message)

/**
 * Tarifas: el cotizador usa la unica tarifa activa. Una tarifa nueva nace activa
 * solo si no hay otra; para cambiar de tarifa se activa la nueva (y se apaga la
 * anterior) con activateDeliveryRateWorkflow. La activa no se borra.
 */
export const deliveryRateWorkflows = recordWorkflows(
  "delivery-rate",
  { module: DELIVERY_MODULE, singular: "DeliveryRate", plural: "DeliveryRates" },
  {
    fields: ["is_active"],
    create: async (input, svc) => {
      const active = await (svc as unknown as Svc).listDeliveryRates({ is_active: true }, { select: ["id"], take: 1 })
      input.is_active = active.length === 0
    },
    remove: (current) => {
      if (current.is_active) {
        throw notAllowed("Es la tarifa activa: activá otra antes de borrarla.")
      }
    },
  }
)

const activateRateStep = createStep(
  "activate-rate",
  async (input: { id: string }, { container }) => {
    const svc: Svc = container.resolve(DELIVERY_MODULE)
    await svc.retrieveDeliveryRate(input.id, { select: ["id"] })
    const previous = await svc.listDeliveryRates({ is_active: true }, { select: ["id"] })
    const others = previous.filter((r) => r.id !== input.id)
    if (others.length) {
      await svc.updateDeliveryRates(others.map((r) => ({ id: r.id, is_active: false })))
    }
    await svc.updateDeliveryRates({ id: input.id, is_active: true })
    return new StepResponse({ id: input.id, is_active: true }, { id: input.id, previous: previous.map((r) => r.id) })
  },
  async (data, { container }) => {
    if (!data) return
    const svc: Svc = container.resolve(DELIVERY_MODULE)
    await svc.updateDeliveryRates({ id: data.id, is_active: data.previous.includes(data.id) })
    const others = data.previous.filter((id) => id !== data.id)
    if (others.length) {
      await svc.updateDeliveryRates(others.map((id) => ({ id, is_active: true })))
    }
  }
)

export const activateDeliveryRateWorkflow = createWorkflow("activate-delivery-rate", (input: { id: string }) => {
  return new WorkflowResponse(activateRateStep(input))
})

export const rateSurchargeWorkflows = recordWorkflows(
  "rate-surcharge",
  { module: DELIVERY_MODULE, singular: "RateSurcharge", plural: "RateSurcharges" },
  {
    create: async (input, svc) => {
      // La tarifa tiene que existir: si no, el retrieve devuelve 404
      await (svc as unknown as Svc).retrieveDeliveryRate(String(input.rate_id), { select: ["id"] })
    },
  }
)

/** Las franjas no pueden repetirse ni terminar antes de empezar. */
async function checkWindow(next: Record<string, unknown>, svc: Svc) {
  if (String(next.starts_at) >= String(next.ends_at)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "La franja tiene que terminar después de empezar.")
  }
  const same = await svc.listDeliveryWindows(
    { starts_at: String(next.starts_at), ends_at: String(next.ends_at) },
    { select: ["id"] }
  )
  if (same.some((w) => w.id !== next.id)) {
    throw new MedusaError(MedusaError.Types.DUPLICATE_ERROR, "Ya existe una franja con ese horario.")
  }
}

export const deliveryWindowWorkflows = recordWorkflows(
  "delivery-window",
  { module: DELIVERY_MODULE, singular: "DeliveryWindow", plural: "DeliveryWindows" },
  {
    fields: ["starts_at", "ends_at"],
    create: (input, svc) => checkWindow(input, svc as unknown as Svc),
    update: (next, svc) => checkWindow(next, svc as unknown as Svc),
  }
)

export const holidayWorkflows = recordWorkflows(
  "holiday",
  { module: DELIVERY_MODULE, singular: "Holiday", plural: "Holidays" },
  {
    create: async (input, svc) => {
      const same = await (svc as unknown as Svc).listHolidays({ date: String(input.date) }, { select: ["id"] })
      if (same.length) {
        throw new MedusaError(MedusaError.Types.DUPLICATE_ERROR, "Ese día ya está cargado como feriado.")
      }
    },
  }
)
