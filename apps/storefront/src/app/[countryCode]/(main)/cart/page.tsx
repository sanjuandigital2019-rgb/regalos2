import { retrieveCart } from "@lib/data/cart"
import { retrieveCustomer } from "@lib/data/customer"
import CartTemplate from "@modules/cart/templates"
import PaymentNotice from "@modules/checkout/components/payment-notice"
import { Metadata } from "next"
import { notFound } from "next/navigation"

export const metadata: Metadata = {
  title: "Carrito | RegalarIA",
  description: "Revisá tu carrito",
}

export default async function Cart({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams
  const cart = await retrieveCart().catch((error) => {
    console.error(error)
    return notFound()
  })

  const customer = await retrieveCustomer()

  return (
    <>
      <div className="content-container pt-6 empty:hidden">
        <PaymentNotice code={error} />
      </div>
      <CartTemplate cart={cart} customer={customer} />
    </>
  )
}
