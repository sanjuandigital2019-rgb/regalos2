import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import QRCode from "qrcode"
import { DELIVERY_MODULE } from "../../../../../modules/delivery"
import DeliveryModuleService from "../../../../../modules/delivery/service"
import { giftCodeForOrder, giftCodeSecret, giftUrl } from "../../../../../modules/gifting/gift-code"

/**
 * GET /admin/deliveries/:id/gift-qr: el QR para imprimir y pegar en el regalo.
 * Lleva a la pagina del destinatario, con la dedicatoria y sin precios.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const deliveryService: DeliveryModuleService = req.scope.resolve(DELIVERY_MODULE)
  const delivery = await deliveryService.retrieveDelivery(req.params.id)

  const code = giftCodeForOrder(delivery.order_id, giftCodeSecret())
  const url = giftUrl(code, process.env.STOREFRONT_URL)
  const svg = await QRCode.toString(url, {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 2,
    color: { dark: "#154f33", light: "#ffffff" },
  })

  res.json({ url, svg })
}
