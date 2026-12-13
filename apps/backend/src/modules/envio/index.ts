import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import EnvioProviderService from "./service"

/** Proveedor de envio: id "envio_regalaria" (identificador "envio" + id de la config). */
export const ENVIO_PROVIDER_ID = "envio_regalaria"

export default ModuleProvider(Modules.FULFILLMENT, {
  services: [EnvioProviderService],
})
