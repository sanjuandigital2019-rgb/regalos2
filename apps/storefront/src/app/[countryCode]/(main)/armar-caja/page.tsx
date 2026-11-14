import { Metadata } from "next"
import { notFound } from "next/navigation"

import { getBoxSizes, getBuilderProducts } from "@lib/data/gift-box"
import { getRegion } from "@lib/data/regions"
import BoxBuilder from "@modules/gift-box/box-builder"

export const metadata: Metadata = {
  title: "Armá tu caja | RegalarIA",
  description: "Elegí el tamaño, los productos, la tarjeta y el mensaje. Calculamos el precio al instante.",
}

export default async function ArmarCajaPage(props: { params: Promise<{ countryCode: string }> }) {
  const { countryCode } = await props.params
  const region = await getRegion(countryCode)
  if (!region) {
    notFound()
  }

  const [sizes, products] = await Promise.all([getBoxSizes(), getBuilderProducts(countryCode)])

  return <BoxBuilder sizes={sizes} products={products} currencyCode={region.currency_code} />
}
