import { generateEntityId, MedusaError } from "@medusajs/framework/utils"
import { createStep, createWorkflow, StepResponse, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { addToCartWorkflow, useQueryGraphStep } from "@medusajs/medusa/core-flows"
import { quoteBox } from "../../lib/gift-box"
import { cartItemsForBox } from "../../modules/gifting/engine/box"

type Input = {
  cart_id: string
  size_code: string
  lines: { variant_id: string; quantity: number }[]
  message?: string | null
  /** Terminacion elegida en la Experiencia (ciruela o marfil) */
  finish?: string | null
}

/** Valida la caja contra el catalogo y devuelve las lineas del carrito. */
const prepareBoxItemsStep = createStep(
  "prepare-box-items",
  async (input: Input & { currency_code: string }, { container }) => {
    const quote = await quoteBox(container, { ...input })
    if (!quote.valid) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, quote.issues.map((i) => i.message).join(" "))
    }
    const groupId = generateEntityId(undefined, "gbx")
    const items = cartItemsForBox(quote.size.box_variant_id, quote.lines, {
      group_id: groupId,
      size_code: quote.size.code,
      message: input.message,
      finish: input.finish,
    })
    return new StepResponse({ items, group_id: groupId })
  }
)

/**
 * Agrega al carrito una caja armada: la caja fisica y su contenido quedan
 * agrupados por metadata. Los precios y el stock se vuelven a validar aca.
 */
export const addGiftBoxToCartWorkflow = createWorkflow("add-gift-box-to-cart", (input: Input) => {
  const { data: carts } = useQueryGraphStep({
    entity: "cart",
    fields: ["id", "currency_code"],
    filters: { id: input.cart_id },
    options: { throwIfKeyNotFound: true },
  }).config({ name: "load-cart-currency" })

  const prepared = prepareBoxItemsStep(
    transform({ input, carts }, ({ input, carts }) => ({ ...input, currency_code: carts[0].currency_code }))
  )

  addToCartWorkflow.runAsStep({
    input: transform({ input, prepared }, ({ input, prepared }) => ({
      cart_id: input.cart_id,
      items: prepared.items,
    })),
  })

  return new WorkflowResponse(transform({ prepared }, ({ prepared }) => ({ gift_box_id: prepared.group_id })))
})
