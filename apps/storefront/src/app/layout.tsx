import { getBaseURL } from "@lib/util/env"
import { Metadata } from "next"

import { SoundProvider } from "@modules/experience/sound"
import "styles/globals.css"

const TITLE = "RegalarIA | Regalar bien, sin complicaciones"
const DESCRIPTION =
  "Encontrá, armá y programá regalos con entrega en el día desde el punto más cercano."

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    siteName: "RegalarIA",
    locale: "es_AR",
    type: "website",
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
}

export default function RootLayout(props: { children: React.ReactNode }) {
  return (
    <html lang="es" data-mode="light">
      <body>
        <SoundProvider>
          <main className="relative">{props.children}</main>
        </SoundProvider>
      </body>
    </html>
  )
}
