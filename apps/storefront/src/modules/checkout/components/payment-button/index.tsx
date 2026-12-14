"use client"

import { payCart } from "@lib/data/checkout"
import { HttpTypes } from "@lib/store-types"
import { Button } from "@modules/common/components/ui"
import { useRouter } from "next/navigation"
import React, { useState } from "react"
import ErrorMessage from "../error-message"

type PaymentButtonProps = {
  cart: HttpTypes.StoreCart
  "data-testid": string
}

/**
 * Crea el pedido (reserva el stock por 30 minutos) y lleva al cliente a pagar
 * a Mercado Pago. Si algo cambio (el envio, el stock), lo muestra y no sigue.
 */
const PaymentButton: React.FC<PaymentButtonProps> = ({ cart, "data-testid": dataTestId }) => {
  const router = useRouter()
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const notReady = !cart.shipping_address || !cart.email || (cart.shipping_methods?.length ?? 0) < 1

  const pay = async () => {
    setSubmitting(true)
    setError(null)
    const result = await payCart()
    if ("error" in result) {
      setError(result.error)
      setSubmitting(false)
      router.refresh()
      return
    }
    window.location.assign(result.redirect)
  }

  return (
    <>
      <Button disabled={notReady} isLoading={submitting} onClick={pay} size="large" data-testid={dataTestId}>
        Pagar con Mercado Pago
      </Button>
      <ErrorMessage error={error} data-testid="payment-error-message" />
    </>
  )
}

export default PaymentButton
