import {
  authenticate,
  configureStoreSearch,
  defineMiddlewares,
  validateAndTransformBody,
} from "@medusajs/framework/http"
import {
  AdminCreatePartnerPoint,
  AdminUpdatePartnerPoint,
} from "./admin/partner-points/validators"
import {
  AdminAdjustStock,
  AdminImportStock,
  AdminSetThreshold,
  AdminTransferStock,
} from "./admin/stock/validators"
import { AdminChangeDeliveryStatus, AdminUpdateDelivery } from "./admin/deliveries/validators"
import { StoreCreateRecipient } from "./store/customers/me/recipients/validators"
import { StoreAdvice, StoreBoxQuote, StoreChat, StoreDedication } from "./store/gifting/validators"
import { StoreQuoteDelivery } from "./store/delivery/validators"
import { requireAccountToComplete } from "./store/carts/middlewares/require-account"
import { enforceSingleItemMinimum } from "./store/carts/middlewares/single-item-minimum"

export default defineMiddlewares({
  routes: [
    // Lo que cuesta menos que el minimo solo se vende dentro de una caja
    {
      method: ["POST"],
      matcher: "/store/carts/:id/line-items",
      middlewares: [enforceSingleItemMinimum],
    },
    // Para pagar hace falta haber ingresado con una cuenta
    {
      method: ["POST"],
      matcher: "/store/carts/:id/complete",
      middlewares: [requireAccountToComplete],
    },
    // The product index declares filterable `status` and `sales_channel_ids`, so
    // the route narrows it to published products in the key's sales channels.
    {
      method: ["POST"],
      matcher: "/store/search",
      middlewares: [
        configureStoreSearch({
          allowed_indexes: {
            product: true,
          },
        }),
      ],
    },
    {
      matcher: "/store/customers/me/recipients*",
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      method: ["POST"],
      matcher: "/store/customers/me/recipients",
      middlewares: [validateAndTransformBody(StoreCreateRecipient)],
    },
    {
      method: ["POST"],
      matcher: "/store/delivery/quote",
      middlewares: [validateAndTransformBody(StoreQuoteDelivery)],
    },
    {
      method: ["POST"],
      matcher: "/store/gifting/chat",
      middlewares: [validateAndTransformBody(StoreChat)],
    },
    {
      method: ["POST"],
      matcher: "/store/gifting/advice",
      middlewares: [validateAndTransformBody(StoreAdvice)],
    },
    {
      method: ["POST"],
      matcher: "/store/gifting/dedication",
      middlewares: [validateAndTransformBody(StoreDedication)],
    },
    {
      method: ["POST"],
      matcher: "/store/gifting/box/quote",
      middlewares: [validateAndTransformBody(StoreBoxQuote)],
    },
    {
      method: ["POST"],
      matcher: "/store/carts/:id/gift-box",
      middlewares: [validateAndTransformBody(StoreBoxQuote)],
    },
    {
      method: ["POST"],
      matcher: "/admin/deliveries/:id/status",
      middlewares: [validateAndTransformBody(AdminChangeDeliveryStatus)],
    },
    {
      method: ["POST"],
      matcher: "/admin/deliveries/:id",
      middlewares: [validateAndTransformBody(AdminUpdateDelivery)],
    },
    {
      method: ["POST"],
      matcher: "/admin/partner-points",
      middlewares: [validateAndTransformBody(AdminCreatePartnerPoint)],
    },
    {
      method: ["POST"],
      matcher: "/admin/partner-points/:id",
      middlewares: [validateAndTransformBody(AdminUpdatePartnerPoint)],
    },
    {
      method: ["POST"],
      matcher: "/admin/stock/adjust",
      middlewares: [validateAndTransformBody(AdminAdjustStock)],
    },
    {
      method: ["POST"],
      matcher: "/admin/stock/transfer",
      middlewares: [validateAndTransformBody(AdminTransferStock)],
    },
    {
      method: ["POST"],
      matcher: "/admin/stock/import",
      bodyParser: { sizeLimit: "2mb" },
      middlewares: [validateAndTransformBody(AdminImportStock)],
    },
    {
      method: ["POST"],
      matcher: "/admin/stock/thresholds",
      middlewares: [validateAndTransformBody(AdminSetThreshold)],
    },
  ],
})
