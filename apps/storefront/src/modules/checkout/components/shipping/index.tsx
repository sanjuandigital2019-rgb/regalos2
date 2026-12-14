"use client"
import { saveDeliveryChoice } from "@lib/data/checkout"
import { DeliveryProblem, DeliveryQuote, quoteCartDelivery } from "@lib/data/checkout"
import { convertToLocale } from "@lib/util/money"
import { CheckCircleSolid, Loader } from "@medusajs/icons"
import { HttpTypes } from "@lib/store-types"
import ErrorMessage from "@modules/checkout/components/error-message"
import Divider from "@modules/common/components/divider"
import { Button, clx, Heading, Text } from "@modules/common/components/ui"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useCallback, useEffect, useState } from "react"
import DeliveryDetails from "./delivery-details"

type ShippingProps = {
  cart: HttpTypes.StoreCart
}

const DAY = new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })

/** "sábado 20 de diciembre" */
export const dayLabel = (date: string) => DAY.format(new Date(`${date}T12:00:00Z`))

const slotText = (date: string, window: { starts_at: string; ends_at: string }) =>
  `${dayLabel(date)}, de ${window.starts_at} a ${window.ends_at} h`

/**
 * Paso de entrega: el cliente elige dia y franja (o "lo antes posible") y el
 * envio se calcula solo con su direccion. Hay una sola opcion, "Envio a
 * domicilio", con el precio del motor logistico.
 */
const Shipping: React.FC<ShippingProps> = ({ cart }) => {
  const [quote, setQuote] = useState<DeliveryQuote | null>(null)
  const [problem, setProblem] = useState<DeliveryProblem | null>(null)
  const [isQuoting, setIsQuoting] = useState(false)

  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  const isOpen = searchParams.get("step") === "delivery"
  const method = cart.shipping_methods?.at(-1)

  const requote = useCallback(async () => {
    setIsQuoting(true)
    const result = await quoteCartDelivery()
    setQuote(result.delivery)
    setProblem(result.problem)
    setIsQuoting(false)
    router.refresh()
  }, [router])

  useEffect(() => {
    if (isOpen && cart.shipping_address?.address_1) {
      requote()
    }
    // Al abrir el paso o al cambiar la direccion
  }, [isOpen, cart.shipping_address?.address_1, cart.shipping_address?.city, requote])

  const chooseNextAvailable = async () => {
    const next = problem?.next_available
    if (!next) return
    setIsQuoting(true)
    const { error } = await saveDeliveryChoice({
      ...(cart.metadata ?? {}),
      delivery_date: next.date,
      delivery_window: next.window,
    })
    if (error) {
      setProblem({ code: "error", message: error, next_available: null })
      setIsQuoting(false)
      return
    }
    await requote()
  }

  const handleEdit = () => {
    router.push(pathname + "?step=delivery", { scroll: false })
  }

  const handleSubmit = () => {
    router.push(pathname + "?step=payment", { scroll: false })
  }

  const meta = (cart.metadata ?? {}) as {
    delivery_date?: string | null
    delivery_window?: { starts_at: string; ends_at: string } | null
  }
  // Se vuelve a montar si el dia o la franja cambian desde afuera (boton de la proxima entrega)
  const detailsKey = `${meta.delivery_date ?? ""}|${meta.delivery_window?.starts_at ?? ""}`

  return (
    <div className="bg-white">
      <div className="flex flex-row items-center justify-between mb-6">
        <Heading
          level="h2"
          className={clx("flex flex-row text-3xl-regular gap-x-2 items-baseline", {
            "opacity-50 pointer-events-none select-none": !isOpen && !method,
          })}
        >
          Entrega
          {!isOpen && method && <CheckCircleSolid />}
        </Heading>
        {!isOpen && cart?.shipping_address && cart?.email && (
          <Text>
            <button
              onClick={handleEdit}
              className="text-ui-fg-interactive hover:text-ui-fg-interactive-hover"
              data-testid="edit-delivery-button"
            >
              Editar
            </button>
          </Text>
        )}
      </div>
      {isOpen ? (
        <>
          <DeliveryDetails key={detailsKey} cart={cart} onSaved={requote} />
          <div className="flex flex-col gap-2 pb-8" data-testid="delivery-quote">
            <span className="font-medium txt-medium text-ui-fg-base">Envío a domicilio</span>
            {!cart.shipping_address?.address_1 ? (
              <Text className="txt-medium text-ui-fg-muted">Cargá la dirección para calcular el envío.</Text>
            ) : isQuoting ? (
              <span className="flex items-center gap-2 txt-medium text-ui-fg-muted">
                <Loader /> Calculando el envío…
              </span>
            ) : quote ? (
              <div className="flex items-start justify-between border border-ui-border-interactive rounded-rounded px-6 py-4">
                <div className="flex flex-col">
                  <span className="txt-medium text-ui-fg-base">
                    {quote.asap ? "Lo antes posible: " : "Llega el "}
                    {slotText(quote.date, quote.window)}
                  </span>
                  <span className="txt-small text-ui-fg-muted">
                    A {quote.distance_km.toLocaleString("es-AR", { maximumFractionDigits: 1 })} km del local que lo
                    prepara
                    {quote.slot_label ? ` · Recargo: ${quote.slot_label}` : ""}
                  </span>
                </div>
                <span className="txt-medium-plus text-ui-fg-base" data-testid="delivery-amount">
                  {convertToLocale({ amount: quote.amount, currency_code: quote.currency_code })}
                </span>
              </div>
            ) : problem ? (
              <div className="flex flex-col gap-3">
                <ErrorMessage error={problem.message} data-testid="delivery-option-error-message" />
                {problem.next_available && (
                  <Button
                    variant="secondary"
                    size="small"
                    onClick={chooseNextAvailable}
                    data-testid="use-next-available"
                  >
                    Entregar el {slotText(problem.next_available.date, problem.next_available.window)} (
                    {convertToLocale({ amount: problem.next_available.total, currency_code: cart.currency_code })})
                  </Button>
                )}
              </div>
            ) : null}
          </div>
          <Button
            size="large"
            onClick={handleSubmit}
            isLoading={isQuoting}
            disabled={!quote || !method}
            data-testid="submit-delivery-option-button"
          >
            Continuar al pago
          </Button>
        </>
      ) : (
        <div className="text-small-regular">
          {method && (
            <div className="flex flex-col w-1/3">
              <Text className="txt-medium-plus text-ui-fg-base mb-1">Envío a domicilio</Text>
              <Text className="txt-medium text-ui-fg-subtle">
                {convertToLocale({ amount: method.amount!, currency_code: cart?.currency_code })}
              </Text>
            </div>
          )}
        </div>
      )}
      <Divider className="mt-8" />
    </div>
  )
}

export default Shipping
