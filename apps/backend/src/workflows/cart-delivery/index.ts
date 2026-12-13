import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { addShippingMethodToCartWorkflow } from "@medusajs/medusa/core-flows"

import { CartDeliveryPlan, planCartDelivery } from "./plan-cart-delivery"

export const planCartDeliveryStep = createStep(
  "plan-cart-delivery",
  async (input: { cart_id: string }, { container }) =>
    new StepResponse(await planCartDelivery(container, input.cart_id))
)

/**
 * Cotiza el envio del carrito con el motor logistico y, si se puede entregar,
 * deja puesto el metodo "Envio a domicilio" del punto elegido con el precio
 * firmado. Si no se puede, no toca el carrito y devuelve el motivo.
 */
export const setCartDeliveryWorkflow = createWorkflow("set-cart-delivery", (input: { cart_id: string }) => {
  const plan = planCartDeliveryStep(input)

  when("delivery-possible", { plan }, ({ plan }) => plan.ok).then(() => {
    const method = transform({ input, plan }, ({ input, plan }) => {
      const ok = plan as Extract<CartDeliveryPlan, { ok: true }>
      return { cart_id: input.cart_id, options: [{ id: ok.shipping_option_id, data: { quote: ok.token } }] }
    })
    addShippingMethodToCartWorkflow.runAsStep({ input: method })
  })

  return new WorkflowResponse(plan)
})
