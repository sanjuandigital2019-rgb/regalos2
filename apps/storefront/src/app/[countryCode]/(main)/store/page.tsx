import { Metadata } from "next"
import { notFound } from "next/navigation"

import { getGiftVocabulary } from "@lib/data/gifting"
import { getRegion } from "@lib/data/regions"
import StoreTemplate from "@modules/store/templates"

export const metadata: Metadata = {
  title: "Catálogo | RegalarIA",
  description: "Explorá todos los regalos, con filtros por ocasión, para quién y gustos.",
}

export default async function StorePage(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params
  const [region, vocabulary] = await Promise.all([getRegion(countryCode), getGiftVocabulary()])

  if (!region) {
    notFound()
  }

  return <StoreTemplate currencyCode={region.currency_code} vocabulary={vocabulary} />
}
