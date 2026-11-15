import { Metadata } from "next"
import { notFound } from "next/navigation"

import { getGiftAdvice } from "@lib/data/advice"
import { getGiftVocabulary } from "@lib/data/gifting"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { priceOf, recommendGifts } from "@lib/util/recommend"
import ProductPreview from "@modules/products/components/product-preview"

export const metadata: Metadata = {
  title: "Asistente de regalos | RegalarIA",
  description: "Contanos para quién es y te sugerimos qué regalar.",
}

type SearchParams = Record<string, string | string[] | undefined>

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) || undefined
const many = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value : value ? [value] : []

export default async function AsistentePage(props: {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<SearchParams>
}) {
  const { countryCode } = await props.params
  const query = await props.searchParams
  const [region, vocabulary] = await Promise.all([getRegion(countryCode), getGiftVocabulary()])
  if (!region) notFound()

  const group = (key: string) => vocabulary.groups.find((g) => g.key === key)?.options ?? []
  const para = one(query.para)
  const ocasion = one(query.ocasion)
  const intencion = one(query.intencion)
  const genero = one(query.genero)
  const gustos = many(query.gusto)
  const budget = Number(one(query.presupuesto))
  const answered = Boolean(para || ocasion || intencion || genero || gustos.length || budget)

  const labelOf = (key: string, value?: string) =>
    value ? group(key).find((o) => o.value === value)?.label : undefined

  let suggestions: ReturnType<typeof recommendGifts> = []
  let advice: { product: (typeof suggestions)[number]["product"]; reason: string }[] = []
  if (answered) {
    const { response } = await listProducts({ countryCode, queryParams: { limit: 100 } })
    suggestions = recommendGifts(response.products, {
      para,
      ocasion,
      intencion,
      genero,
      gustos,
      presupuesto: budget > 0 ? budget : undefined,
    }).slice(0, 8)

    // La IA elige de entre lo que ya cumple (stock y presupuesto) y explica por qué
    const picks = await getGiftAdvice(
      {
        para: labelOf("para", para),
        ocasion: labelOf("ocasion", ocasion),
        intencion: labelOf("intencion", intencion),
        genero: labelOf("genero", genero),
        gustos: gustos.map((g) => labelOf("gusto", g) ?? g),
        presupuesto: budget > 0 ? budget : undefined,
      },
      suggestions.map(({ product, price }) => ({
        handle: product.handle ?? "",
        title: product.title,
        description: product.description,
        price: price ?? priceOf(product) ?? 0,
      }))
    )
    advice = picks.flatMap(({ handle, reason }) => {
      const product = suggestions.find((s) => s.product.handle === handle)?.product
      return product ? [{ product, reason }] : []
    })
  }
  const advised = new Set(advice.map((a) => a.product.id))

  return (
    <div className="content-container py-12 small:py-16 flex flex-col gap-12">
      <div className="flex flex-col gap-4 max-w-2xl">
        <span className="brand-eyebrow">Asistente de regalos</span>
        <h1 className="font-display text-4xl small:text-5xl leading-tight">Contanos para quién es.</h1>
        <p className="text-ui-fg-subtle text-large-regular">
          Respondé lo que sepas. Te mostramos primero lo que más coincide con la persona y la ocasión,
          siempre dentro de tu presupuesto y con stock.
        </p>
      </div>

      <form method="get" className="grid gap-8 small:grid-cols-2 max-w-4xl" data-testid="assistant-form">
        <label className="flex flex-col gap-2">
          <span className="brand-eyebrow">¿Para quién es?</span>
          <select name="para" defaultValue={para ?? ""} className="border border-ui-border-base bg-ui-bg-field p-3">
            <option value="">No lo sé</option>
            {group("para").map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-2">
          <span className="brand-eyebrow">¿Qué querés lograr con el regalo?</span>
          <select name="intencion" defaultValue={intencion ?? ""} className="border border-ui-border-base bg-ui-bg-field p-3">
            <option value="">Todavía no lo sé</option>
            {group("intencion").map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-2">
          <span className="brand-eyebrow">¿Qué ocasión es?</span>
          <select name="ocasion" defaultValue={ocasion ?? ""} className="border border-ui-border-base bg-ui-bg-field p-3">
            <option value="">Ninguna en particular</option>
            {group("ocasion").map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-2">
          <span className="brand-eyebrow">Género de la persona (opcional)</span>
          <select name="genero" defaultValue={genero ?? ""} className="border border-ui-border-base bg-ui-bg-field p-3">
            <option value="">Me da igual</option>
            {group("genero").map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </label>
        <fieldset className="flex flex-col gap-3 small:col-span-2">
          <legend className="brand-eyebrow mb-1">¿Qué le interesa?</legend>
          <div className="flex flex-wrap gap-2">
            {group("gusto").map((o) => (
              <label key={o.value} className="cursor-pointer">
                <input type="checkbox" name="gusto" value={o.value} defaultChecked={gustos.includes(o.value)} className="peer sr-only" />
                <span className="inline-block border border-ui-border-base px-4 py-2 text-small-regular peer-checked:bg-ui-bg-interactive peer-checked:text-ui-fg-on-color peer-focus-visible:outline">
                  {o.label}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="flex flex-col gap-2">
          <span className="brand-eyebrow">¿Cuánto querés gastar como máximo? ($)</span>
          <input type="number" name="presupuesto" min={0} step={500} defaultValue={budget || ""} placeholder="Ej: 15000" className="border border-ui-border-base bg-ui-bg-field p-3" />
        </label>
        <div className="flex items-end">
          <button type="submit" className="brand-btn">Ver sugerencias</button>
        </div>
      </form>

      {answered && (
        <section className="flex flex-col gap-6" aria-live="polite" data-testid="assistant-results">
          {advice.length > 0 && (
            <div className="flex flex-col gap-6" data-testid="assistant-advice">
              <h2 className="font-display text-3xl">Lo que más te recomendamos</h2>
              <ul className="grid gap-6 small:grid-cols-3">
                {advice.map(({ product, reason }) => (
                  <li key={product.id} className="flex flex-col gap-3">
                    <ProductPreview product={product} region={region} />
                    <p className="rounded-rounded bg-[var(--brand-primary-soft)] p-3 text-small-regular">
                      <span aria-hidden className="text-ui-fg-interactive">✦ </span>
                      {reason}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <h2 className="font-display text-3xl">
            {advice.length > 0 ? "Más opciones" : "Nuestras sugerencias"}
          </h2>
          {suggestions.length === 0 ? (
            <p className="text-ui-fg-subtle">
              No encontramos nada con stock dentro de ese presupuesto. Probá subirlo un poco o sacar algún interés.
            </p>
          ) : (
            <ul className="grid grid-cols-2 small:grid-cols-4 gap-x-6 gap-y-10">
              {suggestions
                .filter(({ product }) => !advised.has(product.id))
                .map(({ product }) => (
                  <li key={product.id}>
                    <ProductPreview product={product} region={region} />
                  </li>
                ))}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}
