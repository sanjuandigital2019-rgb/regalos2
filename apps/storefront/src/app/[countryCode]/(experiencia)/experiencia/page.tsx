import { Metadata } from "next"

import ExperienceFlow from "@modules/experience/flow"

export const metadata: Metadata = {
  title: "Armá tu regalo | RegalarIA",
  description: "Elegí un combo, mirá cómo se arma tu caja en 3D, escribí la dedicatoria a mano y seguí el viaje del regalo hasta la puerta.",
}

export default async function ExperiencePage(props: { searchParams: Promise<{ combo?: string; para?: string }> }) {
  const { combo, para } = await props.searchParams
  return <ExperienceFlow combo={combo} forMe={para === "mi"} />
}
