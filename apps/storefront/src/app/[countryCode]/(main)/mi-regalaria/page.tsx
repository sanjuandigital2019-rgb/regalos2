import { Metadata } from "next"

import ClientPanel from "@modules/experience/client-panel"

export const metadata: Metadata = {
  title: "Mi RegalarIA | Tus fechas importantes",
  description: "Guardá los cumpleaños y aniversarios de la gente que querés y te avisamos antes, con ideas para regalar.",
  robots: { index: false },
}

export default function MyRegalarIAPage() {
  return <ClientPanel />
}
