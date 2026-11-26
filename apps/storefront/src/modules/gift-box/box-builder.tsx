"use client"

import clsx from "clsx"
import { useParams, useRouter } from "next/navigation"
import { useEffect, useMemo, useRef, useState, useTransition } from "react"

import { addGiftBoxToCart, quoteGiftBox } from "@lib/data/gift-box"
import { DEMO_MESSAGE, DEMO_MODE } from "@lib/demo"
import { BoxQuote, BoxSize, BuilderProduct } from "@lib/util/gift-box"
import { convertToLocale } from "@lib/util/money"
import { Button, Heading, Text } from "@modules/common/components/ui"
import DedicationAssistant from "./dedication-assistant"

type Props = {
  sizes: BoxSize[]
  products: BuilderProduct[]
  currencyCode: string
}

const money = (amount: number, currency: string) =>
  convertToLocale({ amount, currency_code: currency })

/** Armador de cajas: tamaño, productos, extras, tarjeta y mensaje con precio en vivo. */
const BoxBuilder = ({ sizes, products, currencyCode }: Props) => {
  const { countryCode } = useParams<{ countryCode: string }>()
  const router = useRouter()
  const [sizeCode, setSizeCode] = useState(sizes[1]?.code ?? sizes[0]?.code ?? "")
  const [quantities, setQuantities] = useState<Record<string, number>>({})
  const [message, setMessage] = useState("")
  const [quote, setQuote] = useState<BoxQuote | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const [adding, setAdding] = useState(false)
  const requestId = useRef(0)

  const size = sizes.find((s) => s.code === sizeCode)
  const lines = useMemo(
    () =>
      Object.entries(quantities)
        .filter(([, quantity]) => quantity > 0)
        .map(([variant_id, quantity]) => ({ variant_id, quantity })),
    [quantities]
  )
  const byKind = (kind: BuilderProduct["kind"]) => products.filter((p) => p.kind === kind)
  const count = (kind: BuilderProduct["kind"]) =>
    byKind(kind).reduce((acc, p) => acc + (quantities[p.variant_id] ?? 0), 0)
  const items = count("product")
  const extras = count("extra")
  const hasCard = count("card") > 0

  // El precio y las reglas las calcula el servidor; se pide de nuevo ante cada cambio
  useEffect(() => {
    if (!size || !lines.length) {
      setQuote(null)
      return
    }
    const id = ++requestId.current
    const timer = setTimeout(() => {
      quoteGiftBox({ size_code: size.code, lines, message: hasCard ? message : null })
        .then((result) => {
          if (id === requestId.current) {
            setQuote(result)
            setError(null)
          }
        })
        .catch((e: Error) => id === requestId.current && setError(e.message))
    }, 250)
    return () => clearTimeout(timer)
  }, [size, lines, message, hasCard])

  const change = (product: BuilderProduct, delta: number) => {
    setQuantities((prev) => {
      const next = { ...prev }
      const value = Math.max(0, Math.min(product.available, (prev[product.variant_id] ?? 0) + delta))
      // La tarjeta es una sola por caja
      next[product.variant_id] = product.kind === "card" ? Math.min(value, 1) : value
      if (product.kind === "card" && next[product.variant_id] === 1) {
        for (const other of byKind("card")) {
          if (other.variant_id !== product.variant_id) {
            next[other.variant_id] = 0
          }
        }
      }
      return next
    })
  }

  const add = () => {
    if (!size) {
      return
    }
    if (DEMO_MODE) {
      setError(`${DEMO_MESSAGE}.`)
      return
    }
    setAdding(true)
    setError(null)
    startTransition(async () => {
      try {
        await addGiftBoxToCart(countryCode, { size_code: size.code, lines, message: hasCard ? message : null })
        router.push(`/${countryCode}/cart`)
      } catch (e) {
        setError(e instanceof Error ? e.message : "No se pudo agregar la caja.")
        setAdding(false)
      }
    })
  }

  if (!size) {
    return (
      <div className="content-container py-16">
        <Text>Todavía no hay cajas disponibles.</Text>
      </div>
    )
  }

  const issues = quote?.issues ?? []
  const total = quote?.totals.total ?? size.box_price
  const canAdd = !!quote?.valid && lines.length > 0 && !adding && !pending

  const section = (title: string, kind: BuilderProduct["kind"], hint: string) => {
    const list = byKind(kind)
    if (!list.length) {
      return null
    }
    return (
      <section className="flex flex-col gap-y-3" data-testid={`builder-${kind}`}>
        <div>
          <Heading level="h2" className="text-xl-semi">{title}</Heading>
          <Text className="text-ui-fg-subtle text-small-regular">{hint}</Text>
        </div>
        <ul className="grid grid-cols-1 small:grid-cols-2 gap-3">
          {list.map((product) => {
            const quantity = quantities[product.variant_id] ?? 0
            const soldOut = product.available <= 0
            return (
              <li
                key={product.variant_id}
                className={clsx("flex items-center justify-between gap-3 rounded-rounded border p-3", {
                  "border-ui-border-interactive bg-ui-bg-subtle": quantity > 0,
                  "opacity-50": soldOut,
                })}
              >
                <div className="min-w-0">
                  <p className="txt-compact-medium-plus truncate">{product.title}</p>
                  <p className="txt-compact-small text-ui-fg-subtle">
                    {soldOut ? "Sin stock" : money(product.price, product.currency_code)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-x-2">
                  <button
                    type="button"
                    aria-label={`Quitar ${product.title}`}
                    className="h-8 w-8 rounded-full border disabled:opacity-30"
                    disabled={quantity === 0}
                    onClick={() => change(product, -1)}
                  >
                    −
                  </button>
                  <span className="w-5 text-center" aria-live="polite">{quantity}</span>
                  <button
                    type="button"
                    aria-label={`Agregar ${product.title}`}
                    className="h-8 w-8 rounded-full border disabled:opacity-30"
                    disabled={soldOut || quantity >= product.available}
                    onClick={() => change(product, 1)}
                  >
                    +
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      </section>
    )
  }

  return (
    <div className="content-container py-8 small:py-12" data-testid="box-builder">
      <Heading level="h1" className="text-3xl-regular mb-2">Armá tu caja</Heading>
      <Text className="text-ui-fg-subtle mb-8">
        Elegí el tamaño y lo que va adentro. El precio se calcula al instante y se confirma antes de pagar.
      </Text>

      <div className="flex flex-col small:flex-row gap-10 small:items-start">
        <div className="flex flex-1 flex-col gap-y-10 min-w-0">
          <section className="flex flex-col gap-y-3" data-testid="builder-sizes">
            <Heading level="h2" className="text-xl-semi">1. Tamaño</Heading>
            <ul className="grid grid-cols-1 small:grid-cols-3 gap-3">
              {sizes.map((s) => (
                <li key={s.code}>
                  <button
                    type="button"
                    onClick={() => setSizeCode(s.code)}
                    aria-pressed={s.code === sizeCode}
                    className={clsx("h-full w-full rounded-rounded border p-4 text-left", {
                      "border-ui-border-interactive bg-ui-bg-subtle": s.code === sizeCode,
                    })}
                  >
                    <p className="txt-compact-medium-plus">{s.name}</p>
                    <p className="txt-compact-small text-ui-fg-subtle">Hasta {s.max_items} productos</p>
                    <p className="txt-compact-small mt-1">{money(s.box_price, currencyCode)}</p>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          {section(`2. Productos (${items} de ${size.max_items})`, "product", `Hasta ${size.max_items} en la caja ${size.name.toLowerCase()}.`)}
          {section(`3. Extras (${extras} de ${size.max_extras})`, "extra", "Opcionales: se suman a la caja.")}
          {section("4. Tarjeta", "card", "Una por caja, con tu mensaje impreso.")}

          {hasCard && (
            <section className="flex flex-col gap-y-2" data-testid="builder-message">
              <Heading level="h2" className="text-xl-semi">5. Mensaje</Heading>
              <DedicationAssistant
                maxLength={size.max_message_length}
                items={products
                  .filter((p) => p.kind === "product" && (quantities[p.variant_id] ?? 0) > 0)
                  .map((p) => p.title)}
                current={message}
                onUse={(text) => setMessage(text.slice(0, size.max_message_length))}
              />
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={size.max_message_length}
                rows={4}
                placeholder="Feliz cumple, te queremos mucho…"
                className="w-full rounded-rounded border p-3"
                aria-label="Mensaje de la tarjeta"
              />
              <Text className="text-ui-fg-subtle text-small-regular text-right">
                {message.length} de {size.max_message_length}
              </Text>
            </section>
          )}
        </div>

        <aside className="w-full small:w-[340px] small:shrink-0 small:sticky small:top-24 rounded-rounded border p-5 flex flex-col gap-y-4" data-testid="builder-summary">
          <Heading level="h2" className="text-xl-semi">Tu caja {size.name.toLowerCase()}</Heading>
          {quote && lines.length > 0 ? (
            <dl className="flex flex-col gap-y-1 text-small-regular">
              <Row label="Caja" value={money(quote.totals.box_amount, quote.currency_code)} />
              <Row label={`Productos (${quote.totals.items_count})`} value={money(quote.totals.products_amount, quote.currency_code)} />
              {quote.totals.extras_amount > 0 && <Row label="Extras" value={money(quote.totals.extras_amount, quote.currency_code)} />}
              {quote.totals.card_amount > 0 && <Row label="Tarjeta" value={money(quote.totals.card_amount, quote.currency_code)} />}
            </dl>
          ) : (
            <Text className="text-ui-fg-subtle text-small-regular">Sumá productos para ver el precio de tu caja.</Text>
          )}
          <div className="flex items-baseline justify-between border-t pt-3">
            <span className="txt-compact-medium-plus">Total</span>
            <span className="text-xl-semi" data-testid="builder-total">{money(total, quote?.currency_code ?? currencyCode)}</span>
          </div>
          <Text className="text-ui-fg-subtle text-xsmall-regular">El costo de envío se calcula al poner la dirección.</Text>

          {issues.length > 0 && (
            <ul className="flex flex-col gap-y-1 text-small-regular text-ui-fg-error" role="alert" data-testid="builder-issues">
              {issues.filter((i) => i.code !== "empty").map((issue) => (
                <li key={`${issue.code}-${issue.variant_id ?? ""}`}>{issue.message}</li>
              ))}
            </ul>
          )}
          {error && <p className="text-small-regular text-ui-fg-error" role="alert">{error}</p>}

          <Button size="large" disabled={!canAdd} isLoading={adding || pending} onClick={add} data-testid="builder-add">
            Agregar al carrito
          </Button>
        </aside>
      </div>
    </div>
  )
}

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between">
    <dt className="text-ui-fg-subtle">{label}</dt>
    <dd>{value}</dd>
  </div>
)

export default BoxBuilder
