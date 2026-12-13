import { Metadata } from "next"

import CatalogProvider from "@modules/experience/catalog-provider"
import Welcome from "@modules/experience/welcome"
import ComboGrid from "@modules/home/components/combo-grid"
import ComboHero from "@modules/home/components/combo-hero"
import FeaturedProducts from "@modules/home/components/featured-products"
import GiftPaths from "@modules/home/components/gift-paths"
import WhatIs from "@modules/home/components/what-is"
import { listCollections } from "@lib/data/collections"
import { getExperienceCatalog } from "@lib/data/experience"
import { getRegion } from "@lib/data/regions"

export const metadata: Metadata = {
  title: "RegalarIA | Regalar bien, sin complicaciones",
  description:
    "Encontrá, armá y programá regalos con entrega en el día desde el punto más cercano.",
}

export default async function Home(props: {
  params: Promise<{ countryCode: string }>
}) {
  const params = await props.params

  const { countryCode } = params

  const region = await getRegion(countryCode)

  const [{ collections }, catalog] = await Promise.all([
    listCollections({ fields: "id, handle, title" }),
    getExperienceCatalog(),
  ])

  if (!collections || !region) {
    return null
  }

  return (
    <>
      <Welcome />
      <CatalogProvider catalog={catalog}>
        {catalog.combos.length > 0 && <ComboHero />}
        <GiftPaths />
        {catalog.combos.length > 0 && <ComboGrid />}
      </CatalogProvider>
      <WhatIs />
      {collections.length > 0 && (
        <div className="py-12">
          <ul className="flex flex-col gap-x-6">
            <FeaturedProducts collections={collections} region={region} />
          </ul>
        </div>
      )}
    </>
  )
}
