import { Modules } from "@medusajs/framework/utils"
import { createWorkflow, createStep, StepResponse, WorkflowResponse, transform } from "@medusajs/framework/workflows-sdk"
import { createRemoteLinkStep, useQueryGraphStep } from "@medusajs/medusa/core-flows"
import { MedusaError } from "@medusajs/framework/utils"
import { GIFTING_MODULE } from "../../modules/gifting"
import GiftingModuleService from "../../modules/gifting/service"

export type CreateRecipientInput = {
  customer_id: string
  name: string
  relationship?: string | null
  age_range?: string | null
  interests?: string[]
  usual_budget?: number | null
  notes?: string | null
  dates: {
    kind: "birthday" | "anniversary" | "other"
    label: string
    month: number
    day: number
    year?: number | null
    remind_days_before?: number
  }[]
}

const createRecipientStep = createStep(
  "create-recipient",
  async ({ customer_id: _customer, dates, ...recipient }: CreateRecipientInput, { container }) => {
    const service: GiftingModuleService = container.resolve(GIFTING_MODULE)
    const created = await service.createRecipients({ ...recipient, interests: recipient.interests ?? [] })
    if (dates.length) {
      await service.createImportantDates(dates.map((date) => ({ ...date, recipient_id: created.id })))
    }
    return new StepResponse(created, created.id)
  },
  async (id, { container }) => {
    if (id) {
      const service: GiftingModuleService = container.resolve(GIFTING_MODULE)
      await service.deleteRecipients([id])
    }
  }
)

/** Guarda una persona importante con sus fechas y la vincula al cliente. */
export const createRecipientWorkflow = createWorkflow("create-recipient", (input: CreateRecipientInput) => {
  const recipient = createRecipientStep(input)
  const links = transform({ input, recipient }, ({ input, recipient }) => [
    {
      [Modules.CUSTOMER]: { customer_id: input.customer_id },
      [GIFTING_MODULE]: { recipient_id: recipient.id },
    },
  ])
  createRemoteLinkStep(links)
  return new WorkflowResponse(recipient)
})

const softDeleteRecipientStep = createStep(
  "soft-delete-recipient",
  async (id: string, { container }) => {
    const service: GiftingModuleService = container.resolve(GIFTING_MODULE)
    await service.softDeleteRecipients([id])
    return new StepResponse(id, id)
  },
  async (id, { container }) => {
    if (id) {
      const service: GiftingModuleService = container.resolve(GIFTING_MODULE)
      await service.restoreRecipients([id])
    }
  }
)

const assertOwnerStep = createStep(
  "assert-owner",
  async (
    input: { customer_id: string; recipient_id: string; customers: { recipients?: ({ id: string } | null)[] }[] },
  ) => {
    const owns = input.customers[0]?.recipients?.some((r) => r?.id === input.recipient_id)
    if (!owns) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "No encontramos a esa persona.")
    }
    return new StepResponse(true)
  }
)

/** Borra una persona (y sus fechas), solo si es del cliente que lo pide. */
export const deleteRecipientWorkflow = createWorkflow(
  "delete-recipient",
  (input: { customer_id: string; recipient_id: string }) => {
    const filters = transform({ input }, ({ input }) => ({ id: input.customer_id }))
    const { data: customers } = useQueryGraphStep({
      entity: "customer",
      fields: ["id", "recipients.id"],
      filters,
    }).config({ name: "load-customer-recipients" })
    assertOwnerStep(transform({ input, customers }, ({ input, customers }) => ({ ...input, customers })) as any)
    const id = transform({ input }, ({ input }) => input.recipient_id)
    return new WorkflowResponse(softDeleteRecipientStep(id))
  }
)
