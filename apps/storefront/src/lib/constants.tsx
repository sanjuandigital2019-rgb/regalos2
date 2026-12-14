import { CreditCard } from "@medusajs/icons"
import React from "react"

/* Medios de pago de un pedido, por proveedor. */
export const paymentInfoMap: Record<string, { title: string; icon: React.JSX.Element }> = {
  mercadopago: {
    title: "Mercado Pago",
    icon: <CreditCard />,
  },
  // Solo en desarrollo local, cuando no hay credenciales de Mercado Pago
  prueba: {
    title: "Pago de prueba",
    icon: <CreditCard />,
  },
}
