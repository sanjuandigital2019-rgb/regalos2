"use client"

import { CheckCircleSolid, CreditCard } from "@medusajs/icons"
import { HttpTypes } from "@lib/store-types"
import Divider from "@modules/common/components/divider"
import { Button, Container, Heading, Text, clx } from "@modules/common/components/ui"
import { usePathname, useRouter, useSearchParams } from "next/navigation"

/**
 * El cobro es siempre con Mercado Pago (tarjeta, dinero en cuenta, efectivo):
 * el cliente elige ahi como pagar. Este paso solo lo cuenta.
 */
const Payment = ({ cart }: { cart: HttpTypes.StoreCart }) => {
  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  const isOpen = searchParams.get("step") === "payment"
  const paymentReady = (cart.shipping_methods?.length ?? 0) > 0

  const goTo = (step: string) => {
    const params = new URLSearchParams(searchParams)
    params.set("step", step)
    router.push(`${pathname}?${params.toString()}`, { scroll: false })
  }

  return (
    <div className="bg-white">
      <div className="flex flex-row items-center justify-between mb-6">
        <Heading
          level="h2"
          className={clx("flex flex-row text-3xl-regular gap-x-2 items-baseline", {
            "opacity-50 pointer-events-none select-none": !isOpen && !paymentReady,
          })}
        >
          Pago
          {!isOpen && paymentReady && <CheckCircleSolid />}
        </Heading>
      </div>
      <div className="flex items-start gap-x-3">
        <Container className="flex items-center h-7 w-fit p-2 bg-ui-button-neutral-hover">
          <CreditCard />
        </Container>
        <div>
          <Text className="txt-medium-plus text-ui-fg-base">Mercado Pago</Text>
          <Text className="txt-medium text-ui-fg-subtle" data-testid="payment-method-summary">
            Pagás con tarjeta, dinero en cuenta o efectivo. Vas a elegir cómo en el siguiente paso.
          </Text>
        </div>
      </div>
      {isOpen && (
        <Button
          size="large"
          className="mt-6"
          onClick={() => goTo("review")}
          disabled={!paymentReady}
          data-testid="submit-payment-button"
        >
          Continuar a la revisión
        </Button>
      )}
      <Divider className="mt-8" />
    </div>
  )
}

export default Payment
