"use client"

import { isManual, isMercadoPago } from "@lib/constants"
import { placeOrder } from "@lib/data/cart"
import { HttpTypes } from "@medusajs/types"
import { Button } from "@modules/common/components/ui"
import React, { useState } from "react"
import ErrorMessage from "../error-message"

type PaymentButtonProps = {
  cart: HttpTypes.StoreCart
  "data-testid": string
}

const PaymentButton: React.FC<PaymentButtonProps> = ({
  cart,
  "data-testid": dataTestId,
}) => {
  const notReady =
    !cart ||
    !cart.shipping_address ||
    !cart.billing_address ||
    !cart.email ||
    (cart.shipping_methods?.length ?? 0) < 1

  const paymentSession = cart.payment_collection?.payment_sessions?.[0]

  switch (true) {
    case isMercadoPago(paymentSession?.provider_id):
      return (
        <MercadoPagoPaymentButton
          notReady={notReady}
          checkoutUrl={paymentSession?.data?.checkout_url as string | undefined}
          data-testid={dataTestId}
        />
      )
    case isManual(paymentSession?.provider_id):
      return (
        <ManualTestPaymentButton notReady={notReady} data-testid={dataTestId} />
      )
    default:
      return <Button disabled>Elegí un medio de pago</Button>
  }
}

/** Lleva al cliente a pagar a Mercado Pago; al volver se confirma el pedido. */
const MercadoPagoPaymentButton = ({
  notReady,
  checkoutUrl,
  "data-testid": dataTestId,
}: {
  notReady: boolean
  checkoutUrl?: string
  "data-testid"?: string
}) => {
  const [redirecting, setRedirecting] = useState(false)

  return (
    <>
      <Button
        disabled={notReady || !checkoutUrl}
        isLoading={redirecting}
        onClick={() => {
          setRedirecting(true)
          window.location.assign(checkoutUrl!)
        }}
        size="large"
        data-testid={dataTestId}
      >
        Pagar con Mercado Pago
      </Button>
      {!checkoutUrl && (
        <ErrorMessage
          error="No se pudo preparar el pago. Volvé al paso anterior y elegí el medio de pago otra vez."
          data-testid="mercadopago-error-message"
        />
      )}
    </>
  )
}

const ManualTestPaymentButton = ({ notReady }: { notReady: boolean }) => {
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const onPaymentCompleted = async () => {
    await placeOrder()
      .catch((err) => {
        setErrorMessage(err.message)
      })
      .finally(() => {
        setSubmitting(false)
      })
  }

  const handlePayment = () => {
    setSubmitting(true)

    onPaymentCompleted()
  }

  return (
    <>
      <Button
        disabled={notReady}
        isLoading={submitting}
        onClick={handlePayment}
        size="large"
        data-testid="submit-order-button"
      >
        Confirmar pedido
      </Button>
      <ErrorMessage
        error={errorMessage}
        data-testid="manual-payment-error-message"
      />
    </>
  )
}

export default PaymentButton
