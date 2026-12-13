import { CreditCard } from "@medusajs/icons"
import React from "react"

/* Medios de pago que puede ofrecer la region, por provider_id. */
export const paymentInfoMap: Record<
  string,
  { title: string; icon: React.JSX.Element }
> = {
  pp_mercadopago_mercadopago: {
    title: "Mercado Pago",
    icon: <CreditCard />,
  },
  // Solo en desarrollo local, cuando no hay credenciales de Mercado Pago
  pp_system_default: {
    title: "Pago de prueba",
    icon: <CreditCard />,
  },
}

export const isMercadoPago = (providerId?: string) => {
  return providerId?.startsWith("pp_mercadopago_")
}
export const isManual = (providerId?: string) => {
  return providerId?.startsWith("pp_system_default")
}
