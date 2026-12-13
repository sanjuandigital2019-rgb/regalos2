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

export type UpdateRecipientInput = {
  customer_id: string
  recipient_id: string
  name?: string
  relationship?: string | null
  age_range?: string | null
  interests?: string[]
  usual_budget?: number | null
  notes?: string | null
  dates?: (CreateRecipientInput["dates"][number] & { id?: string })[]
}

type DateRow = { id: string; kind: string; label: string; month: number; day: number; year: number | null; remind_days_before: number; last_reminded_year: number | null }

const DATE_FIELDS = ["id", "kind", "label", "month", "day", "year", "remind_days_before", "last_reminded_year"]

const updateRecipientStep = createStep(
  "update-recipient",
  async ({ customer_id: _c, recipient_id, dates, ...fields }: UpdateRecipientInput, { container }) => {
    const service: GiftingModuleService = container.resolve(GIFTING_MODULE)
    const keys = Object.keys(fields)
    const before = await service.retrieveRecipient(recipient_id, { select: ["id", ...keys] as never })
    const previousDates = (await service.listImportantDates({ recipient: { id: recipient_id } } as never, {
      select: DATE_FIELDS as never,
    })) as unknown as DateRow[]

    const recipient = keys.length ? await service.updateRecipients({ id: recipient_id, ...fields }) : before

    let created: string[] = []
    if (dates) {
      const known = new Map(previousDates.map((d) => [d.id, d]))
      const unknown = dates.find((d) => d.id && !known.has(d.id))
      if (unknown) {
        throw new MedusaError(MedusaError.Types.NOT_FOUND, "Una de las fechas no es de esta persona.")
      }
      const keep = new Set(dates.filter((d) => d.id).map((d) => d.id))
      const removed = previousDates.filter((d) => !keep.has(d.id)).map((d) => d.id)
      if (removed.length) await service.softDeleteImportantDates(removed)
      for (const d of dates.filter((d) => d.id)) {
        const old = known.get(d.id!)!
        // Si cambia el dia, el recordatorio de este anio vuelve a estar pendiente
        const moved = old.month !== d.month || old.day !== d.day
        await service.updateImportantDates({ ...d, id: d.id!, ...(moved ? { last_reminded_year: null } : {}) })
      }
      const fresh = dates.filter((d) => !d.id)
      if (fresh.length) {
        const rows = await service.createImportantDates(fresh.map((d) => ({ ...d, recipient_id })))
        created = rows.map((r) => r.id)
      }
    }
    return new StepResponse(recipient, { before, previousDates: dates ? previousDates : null, created })
  },
  async (data, { container }) => {
    if (!data) return
    const service: GiftingModuleService = container.resolve(GIFTING_MODULE)
    await service.updateRecipients(data.before as never)
    if (data.previousDates) {
      if (data.created.length) await service.deleteImportantDates(data.created)
      const ids = data.previousDates.map((d) => d.id)
      if (ids.length) {
        await service.restoreImportantDates(ids)
        await service.updateImportantDates(data.previousDates as never)
      }
    }
  }
)

/** Cambia los datos y las fechas de una persona, solo si es del cliente que lo pide. */
export const updateRecipientWorkflow = createWorkflow("update-recipient", (input: UpdateRecipientInput) => {
  const filters = transform({ input }, ({ input }) => ({ id: input.customer_id }))
  const { data: customers } = useQueryGraphStep({
    entity: "customer",
    fields: ["id", "recipients.id"],
    filters,
  }).config({ name: "load-customer-recipients-for-update" })
  assertOwnerStep(
    transform({ input, customers }, ({ input, customers }) => ({
      customer_id: input.customer_id,
      recipient_id: input.recipient_id,
      customers,
    })) as any
  ).config({ name: "assert-owner-for-update" })
  return new WorkflowResponse(updateRecipientStep(input))
})
