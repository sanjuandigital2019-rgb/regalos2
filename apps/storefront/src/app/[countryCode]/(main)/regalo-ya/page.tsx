import { Metadata } from "next"
import { notFound } from "next/navigation"

import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { inStock, isGiftable, priceOf } from "@lib/util/recommend"
import ProductPreview from "@modules/products/components/product-preview"

export const metadata: Metadata = {
  title: "Necesito un regalo ya | RegalarIA",
  description: "Lo que tiene stock ahora, ordenado por precio.",
}

export default async function RegaloYaPage(props: {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<{ presupuesto?: string }>
}) {
  const { countryCode } = await props.params
  const { presupuesto } = await props.searchParams
  const region = await getRegion(countryCode)
  if (!region) notFound()

  const budget = Number(presupuesto) || 0
  const { response } = await listProducts({ countryCode, queryParams: { limit: 100 } })
  const products = response.products
    .filter((p) => isGiftable(p) && inStock(p) && priceOf(p) !== null)
    .filter((p) => !budget || (priceOf(p) as number) <= budget)
    .sort((a, b) => (priceOf(a) as number) - (priceOf(b) as number))

  return (
    <div className="content-container py-12 small:py-16 flex flex-col gap-10">
      <div className="flex flex-col gap-4 max-w-2xl">
        <span className="brand-eyebrow">Necesito un regalo ya</span>
        <h1 className="font-display text-4xl small:text-5xl leading-tight">Lo que tenemos listo ahora.</h1>
        <p className="text-ui-fg-subtle text-large-regular">
          Productos con stock en nuestros puntos, del más accesible al más caro. La franja de entrega la elegís al pagar.
        </p>
      </div>
      <form method="get" className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-2">
          <span className="brand-eyebrow">Presupuesto máximo ($)</span>
          <input type="number" name="presupuesto" min={0} step={500} defaultValue={budget || ""} placeholder="Ej: 10000" className="border border-ui-border-base bg-ui-bg-field p-3" />
        </label>
        <button type="submit" className="brand-btn">Filtrar</button>
      </form>
      {products.length === 0 ? (
        <p className="text-ui-fg-subtle">No hay productos con stock dentro de ese presupuesto.</p>
      ) : (
        <ul className="grid grid-cols-2 small:grid-cols-4 gap-x-6 gap-y-10" data-testid="urgent-products">
          {products.map((product) => (
            <li key={product.id}>
              <ProductPreview product={product} region={region} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
