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
import { restrictGuardians } from "./admin/middlewares/restrict-guardians"
import { checkUploadedImages, limitUploadSize } from "./admin/middlewares/guard-uploads"
import { AdminSetRole } from "./admin/team/validators"
import { AdminCreateBoxSize, AdminUpdateBoxSize } from "./admin/box-sizes/validators"
import { AdminCreateCombo, AdminUpdateCombo } from "./admin/combos/validators"
import { AdminSalesSummary } from "./admin/sales/validators"
import {
  AdminCreateHoliday,
  AdminCreateRate,
  AdminCreateSurcharge,
  AdminCreateWindow,
  AdminUpdateHoliday,
  AdminUpdateRate,
  AdminUpdateSurcharge,
  AdminUpdateWindow,
} from "./admin/delivery-settings/validators"
import { StoreCreateRecipient, StoreUpdateRecipient } from "./store/customers/me/recipients/validators"
import { StoreAdvice, StoreBoxQuote, StoreChat, StoreDedication } from "./store/gifting/validators"
import { StoreQuoteDelivery } from "./store/delivery/validators"
import { requireAccountToComplete } from "./store/carts/middlewares/require-account"
import { blockTestPaymentOnComplete } from "./store/carts/middlewares/block-test-payment"
import { requoteBeforePayment, verifyDeliveryOnComplete } from "./store/carts/middlewares/delivery-quote"
import { blockTestPaymentSession } from "./store/payment-collections/middlewares/block-test-payment"
import { enforceSingleItemMinimum } from "./store/carts/middlewares/single-item-minimum"
import {
  validateDeliveryChoiceOnComplete,
  validateDeliveryChoiceOnUpdate,
} from "./store/carts/middlewares/validate-delivery-choice"

export default defineMiddlewares({
  routes: [
    // Un Guardian solo puede usar Entregas: todo lo demas del panel le queda cerrado
    {
      matcher: "/admin*",
      middlewares: [restrictGuardians],
    },
    // Tope de tamano de las fotos: con un matcher comodin corre antes de que Medusa lea el archivo
    {
      method: ["POST"],
      matcher: "/admin*",
      middlewares: [limitUploadSize],
    },
    {
      method: ["POST"],
      matcher: "/admin/team/:id",
      middlewares: [validateAndTransformBody(AdminSetRole)],
    },
    // Configuracion de envios y cajas
    {
      method: ["POST"],
      matcher: "/admin/delivery-settings/rates",
      middlewares: [validateAndTransformBody(AdminCreateRate)],
    },
    {
      method: ["POST"],
      matcher: "/admin/delivery-settings/rates/:id",
      middlewares: [validateAndTransformBody(AdminUpdateRate)],
    },
    {
      method: ["POST"],
      matcher: "/admin/delivery-settings/rates/:id/surcharges",
      middlewares: [validateAndTransformBody(AdminCreateSurcharge)],
    },
    {
      method: ["POST"],
      matcher: "/admin/delivery-settings/surcharges/:id",
      middlewares: [validateAndTransformBody(AdminUpdateSurcharge)],
    },
    {
      method: ["POST"],
      matcher: "/admin/delivery-settings/windows",
      middlewares: [validateAndTransformBody(AdminCreateWindow)],
    },
    {
      method: ["POST"],
      matcher: "/admin/delivery-settings/windows/:id",
      middlewares: [validateAndTransformBody(AdminUpdateWindow)],
    },
    {
      method: ["POST"],
      matcher: "/admin/delivery-settings/holidays",
      middlewares: [validateAndTransformBody(AdminCreateHoliday)],
    },
    {
      method: ["POST"],
      matcher: "/admin/delivery-settings/holidays/:id",
      middlewares: [validateAndTransformBody(AdminUpdateHoliday)],
    },
    {
      method: ["POST"],
      matcher: "/admin/box-sizes",
      middlewares: [validateAndTransformBody(AdminCreateBoxSize)],
    },
    {
      method: ["POST"],
      matcher: "/admin/box-sizes/:id",
      middlewares: [validateAndTransformBody(AdminUpdateBoxSize)],
    },
    // Fotos del panel: solo imagenes de verdad y con tamano limitado
    {
      method: ["POST"],
      matcher: "/admin/uploads",
      middlewares: [checkUploadedImages],
    },
    {
      method: ["POST"],
      matcher: "/admin/combos",
      middlewares: [validateAndTransformBody(AdminCreateCombo)],
    },
    {
      method: ["POST"],
      matcher: "/admin/combos/:id",
      middlewares: [validateAndTransformBody(AdminUpdateCombo)],
    },
    {
      method: ["POST"],
      matcher: "/admin/sales/summary",
      middlewares: [validateAndTransformBody(AdminSalesSummary)],
    },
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
      middlewares: [
        requireAccountToComplete,
        blockTestPaymentOnComplete,
        validateDeliveryChoiceOnComplete,
        verifyDeliveryOnComplete,
      ],
    },
    // Fecha, franja e instrucciones de entrega: el servidor no confia en la tienda
    {
      method: ["POST"],
      matcher: "/store/carts/:id",
      middlewares: [validateDeliveryChoiceOnUpdate],
    },
    // En produccion no existe el pago de prueba
    {
      method: ["POST"],
      matcher: "/store/payment-collections/:id/payment-sessions",
      // Y antes de cobrar se recotiza el envio
      middlewares: [blockTestPaymentSession, requoteBeforePayment],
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
      matcher: "/store/customers/me/recipients/:id",
      middlewares: [validateAndTransformBody(StoreUpdateRecipient)],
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
