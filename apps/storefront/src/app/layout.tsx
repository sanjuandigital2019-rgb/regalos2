import { DEMO_MESSAGE, DEMO_MODE } from "@lib/demo"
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
        {DEMO_MODE && (
          <div
            className="bg-orange-100 text-orange-800 text-center text-small-regular px-4 py-2"
            data-testid="demo-banner"
          >
            {DEMO_MESSAGE}. Los productos y precios son de muestra.
          </div>
        )}
        <SoundProvider>
          <main className="relative">{props.children}</main>
        </SoundProvider>
      </body>
    </html>
  )
}
