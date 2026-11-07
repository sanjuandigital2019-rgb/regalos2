import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { addGiftBoxToCartWorkflow } from "../../../../../workflows/add-gift-box-to-cart"
import { StoreBoxQuoteType } from "../../../gifting/validators"

/** POST /store/carts/:id/gift-box: agrega una caja armada al carrito. */
export async function POST(req: MedusaRequest<StoreBoxQuoteType>, res: MedusaResponse) {
  const { result } = await addGiftBoxToCartWorkflow(req.scope).run({
    input: { cart_id: req.params.id, ...req.validatedBody },
  })
  if (!result) {
    throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, "No se pudo agregar la caja.")
  }
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [cart],
  } = await query.graph({
    entity: "cart",
    fields: ["id", "currency_code", "subtotal", "total", "items.*", "items.metadata"],
    filters: { id: req.params.id },
  })
  res.status(201).json({ cart, gift_box_id: result.gift_box_id })
}
