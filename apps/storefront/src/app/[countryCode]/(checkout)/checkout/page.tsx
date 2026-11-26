import { retrieveCart } from "@lib/data/cart"
import { retrieveCustomer } from "@lib/data/customer"
import { getFeatures } from "@lib/data/google-auth"
import CheckoutLogin from "@modules/checkout/components/checkout-login"
import PaymentWrapper from "@modules/checkout/components/payment-wrapper"
import CheckoutForm from "@modules/checkout/templates/checkout-form"
import CheckoutSummary from "@modules/checkout/templates/checkout-summary"
import { Metadata } from "next"
import { notFound } from "next/navigation"

export const metadata: Metadata = {
  title: "Pago | RegalarIA",
}

export default async function Checkout({
  params,
}: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await params
  const cart = await retrieveCart()

  if (!cart) {
    return notFound()
  }

  const [customer, features] = await Promise.all([retrieveCustomer(), getFeatures()])

  // Se explora y se arma el carrito sin cuenta; para pagar hay que ingresar
  if (!customer && features.account_required) {
    return (
      <CheckoutLogin
        googleOnly={features.google_login}
        returnTo={`/${countryCode}/checkout`}
      />
    )
  }

  return (
    <div className="grid grid-cols-1 small:grid-cols-[1fr_416px] content-container gap-x-40 py-12">
      <PaymentWrapper cart={cart}>
        <CheckoutForm cart={cart} customer={customer} />
      </PaymentWrapper>
      <CheckoutSummary cart={cart} />
    </div>
  )
}
