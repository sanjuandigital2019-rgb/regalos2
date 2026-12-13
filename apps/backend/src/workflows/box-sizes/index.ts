import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"

import { GIFTING_MODULE } from "../../modules/gifting"
import GiftingModuleService from "../../modules/gifting/service"

export type BoxSizeInput = {
  code?: string
  name?: string
  description?: string | null
  max_items?: number
  max_extras?: number
  max_message_length?: number
  sort_order?: number
  is_active?: boolean
  /** Variante del producto "caja" que se vende para este tamaño */
  variant_id?: string
}

type Container = Parameters<Parameters<typeof createStep>[1]>[1]["container"]

/** La variante tiene que existir y ser de un producto marcado como caja (gift_kind = box). */
async function checkBoxVariant(container: Container, variantId: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [variant],
  } = await query.graph({
    entity: "product_variant",
    fields: ["id", "product.metadata"],
    filters: { id: variantId },
  })
  if (!variant) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "No existe esa variante de producto.")
  }
  if ((variant.product?.metadata as Record<string, unknown> | null)?.gift_kind !== "box") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "La variante tiene que ser de un producto de tipo caja (metadata gift_kind = box)."
    )
  }
}

async function checkCode(svc: GiftingModuleService, code: string, id?: string) {
  const same = await svc.listGiftBoxSizes({ code }, { select: ["id"] })
  if (same.some((b) => b.id !== id)) {
    throw new MedusaError(MedusaError.Types.DUPLICATE_ERROR, `Ya existe un tamaño con el código "${code}".`)
  }
}

const linkFor = (boxId: string, variantId: string) => ({
  [GIFTING_MODULE]: { gift_box_size_id: boxId },
  [Modules.PRODUCT]: { product_variant_id: variantId },
})

async function currentVariant(container: Container, boxId: string): Promise<string | null> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [box],
  } = await query.graph({ entity: "gift_box_size", fields: ["id", "product_variant.id"], filters: { id: boxId } })
  return box?.product_variant?.id ?? null
}

const createBoxSizeStep = createStep(
  "create-box-size",
  async (input: BoxSizeInput & { code: string; name: string; max_items: number; variant_id: string }, { container }) => {
    const svc: GiftingModuleService = container.resolve(GIFTING_MODULE)
    await checkCode(svc, input.code)
    await checkBoxVariant(container, input.variant_id)
    const { variant_id, ...data } = input
    const box = await svc.createGiftBoxSizes(data)
    await container.resolve(ContainerRegistrationKeys.LINK).create(linkFor(box.id, variant_id))
    return new StepResponse(box, { id: box.id, variant_id })
  },
  async (created, { container }) => {
    if (!created) return
    await container.resolve(ContainerRegistrationKeys.LINK).dismiss(linkFor(created.id, created.variant_id))
    await (container.resolve(GIFTING_MODULE) as GiftingModuleService).deleteGiftBoxSizes([created.id])
  }
)

const updateBoxSizeStep = createStep(
  "update-box-size",
  async (input: BoxSizeInput & { id: string }, { container }) => {
    const svc: GiftingModuleService = container.resolve(GIFTING_MODULE)
    const { id, variant_id, ...data } = input
    const fields = Object.keys(data)
    const before = await svc.retrieveGiftBoxSize(id, { select: ["id", ...fields] as never })
    if (data.code) await checkCode(svc, data.code, id)

    const previousVariant = await currentVariant(container, id)
    if (variant_id && variant_id !== previousVariant) {
      await checkBoxVariant(container, variant_id)
    }
    const box = fields.length ? await svc.updateGiftBoxSizes({ id, ...data }) : before
    if (variant_id && variant_id !== previousVariant) {
      const link = container.resolve(ContainerRegistrationKeys.LINK)
      if (previousVariant) await link.dismiss(linkFor(id, previousVariant))
      await link.create(linkFor(id, variant_id))
    }
    return new StepResponse(box, { before, previousVariant, newVariant: variant_id ?? null })
  },
  async (data, { container }) => {
    if (!data) return
    const svc: GiftingModuleService = container.resolve(GIFTING_MODULE)
    await svc.updateGiftBoxSizes(data.before as never)
    if (data.newVariant && data.newVariant !== data.previousVariant) {
      const link = container.resolve(ContainerRegistrationKeys.LINK)
      await link.dismiss(linkFor(data.before.id, data.newVariant))
      if (data.previousVariant) await link.create(linkFor(data.before.id, data.previousVariant))
    }
  }
)

const deleteBoxSizeStep = createStep(
  "delete-box-size",
  async (input: { id: string }, { container }) => {
    const svc: GiftingModuleService = container.resolve(GIFTING_MODULE)
    await svc.retrieveGiftBoxSize(input.id, { select: ["id"] })
    await svc.softDeleteGiftBoxSizes([input.id])
    return new StepResponse({ id: input.id, deleted: true }, input.id)
  },
  async (id, { container }) => {
    if (id) await (container.resolve(GIFTING_MODULE) as GiftingModuleService).restoreGiftBoxSizes([id])
  }
)

export const createBoxSizeWorkflow = createWorkflow(
  "create-box-size",
  (input: BoxSizeInput & { code: string; name: string; max_items: number; variant_id: string }) =>
    new WorkflowResponse(createBoxSizeStep(input))
)
export const updateBoxSizeWorkflow = createWorkflow(
  "update-box-size",
  (input: BoxSizeInput & { id: string }) => new WorkflowResponse(updateBoxSizeStep(input))
)
export const deleteBoxSizeWorkflow = createWorkflow(
  "delete-box-size",
  (input: { id: string }) => new WorkflowResponse(deleteBoxSizeStep(input))
)
