import { Metadata } from "next"

import OpenGift from "@modules/experience/open-gift"

export const metadata: Metadata = {
  title: "Te mandaron un regalo | RegalarIA",
  description: "Abrí tu regalo y leé el mensaje que te dejaron.",
  robots: { index: false },
}

export default async function OpenGiftPage(props: { searchParams: Promise<{ d?: string }> }) {
  const { d } = await props.searchParams
  return <OpenGift data={d ?? ""} />
}
