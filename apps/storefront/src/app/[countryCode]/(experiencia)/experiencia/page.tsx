import { Metadata } from "next"

import { getExperienceCatalog } from "@lib/data/experience"
import CatalogProvider from "@modules/experience/catalog-provider"
import ExperienceFlow from "@modules/experience/flow"

export const metadata: Metadata = {
  title: "Armá tu regalo | RegalarIA",
  description: "Elegí un combo o armalo a tu gusto, escribí la dedicatoria a mano y mirá cómo se arma tu caja en 3D.",
}

export default async function ExperiencePage(props: { searchParams: Promise<{ combo?: string; para?: string }> }) {
  const [{ combo, para }, catalog] = await Promise.all([props.searchParams, getExperienceCatalog()])
  return (
    <CatalogProvider catalog={catalog}>
      <ExperienceFlow combo={combo} forMe={para === "mi"} />
    </CatalogProvider>
  )
}
