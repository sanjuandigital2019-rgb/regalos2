import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { giftCodeSecret, orderIdFromGiftCode } from "../../../../modules/gifting/gift-code"
import { buildGiftView } from "../../../../modules/gifting/gift-view"

/**
 * GET /store/gifts/:code: lo que ve quien recibe el regalo al escanear el QR.
 * Devuelve la dedicatoria y el contenido, nunca precios, direccion ni datos
 * de quien compro. Un codigo invalido o alterado responde 404.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const orderId = orderIdFromGiftCode(req.params.code, giftCodeSecret())
  if (!orderId) {
    return res.status(404).json({ message: "Regalo no encontrado" })
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [order],
  } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "items.title",
      "items.product_title",
      "items.product_handle",
      "items.thumbnail",
      "items.quantity",
      "items.detail.quantity",
      "items.metadata",
    ],
    filters: { id: orderId },
  })
  if (!order) {
    return res.status(404).json({ message: "Regalo no encontrado" })
  }

  res.setHeader("Cache-Control", "no-store")
  res.json({ gift: buildGiftView(order as Parameters<typeof buildGiftView>[0]) })
}
