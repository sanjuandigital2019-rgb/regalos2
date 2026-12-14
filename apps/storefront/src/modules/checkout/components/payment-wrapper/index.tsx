import { HttpTypes } from "@lib/store-types"
import React from "react"

type PaymentWrapperProps = {
  cart: HttpTypes.StoreCart
  children: React.ReactNode
}

/** Contenedor del checkout. Mercado Pago se paga fuera del sitio y no necesita un proveedor en la página. */
const PaymentWrapper: React.FC<PaymentWrapperProps> = ({ children }) => {
  return <div>{children}</div>
}

export default PaymentWrapper
