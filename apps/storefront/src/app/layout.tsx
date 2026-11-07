import { DEMO_MESSAGE, DEMO_MODE } from "@lib/demo"
import { getBaseURL } from "@lib/util/env"
import { Metadata } from "next"
import "styles/globals.css"

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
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
        <main className="relative">{props.children}</main>
      </body>
    </html>
  )
}
