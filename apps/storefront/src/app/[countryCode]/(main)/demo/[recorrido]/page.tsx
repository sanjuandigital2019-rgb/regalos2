import { Metadata } from "next"
import { notFound } from "next/navigation"

import DemoPlayer from "@modules/demo/player"
import { recorridoById } from "@modules/demo/recorridos"

type Props = { params: Promise<{ countryCode: string; recorrido: string }> }

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { recorrido } = await props.params
  const r = recorridoById(recorrido)
  return r ? { title: `${r.name} · Demo RegalarIA`, description: r.summary } : {}
}

export default async function DemoRecorridoPage(props: Props) {
  const { recorrido } = await props.params
  if (!recorridoById(recorrido)) notFound()
  return <DemoPlayer id={recorrido} />
}
