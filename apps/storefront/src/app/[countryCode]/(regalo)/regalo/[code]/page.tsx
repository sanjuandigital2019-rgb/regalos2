import { Metadata } from "next"
import { notFound } from "next/navigation"

import { getGift } from "@lib/data/gifts"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

export const metadata: Metadata = {
  title: "Te hicieron un regalo | RegalarIA",
  description: "Alguien pensó en vos.",
  // Es una pagina privada: se llega solo con el QR
  robots: { index: false, follow: false },
}

export default async function GiftPage(props: {
  params: Promise<{ countryCode: string; code: string }>
}) {
  const { code } = await props.params
  const gift = await getGift(code)

  if (!gift) {
    notFound()
  }

  return (
    <main className="content-container max-w-xl pb-16" data-testid="gift-page">
      <div className="flex flex-col items-center gap-3 text-center pt-4">
        <span className="brand-eyebrow">Te hicieron un regalo</span>
        <h1 className="font-display text-4xl small:text-5xl leading-[1.05] text-ui-fg-base">
          Alguien pensó <span className="text-ui-fg-interactive">en vos</span>.
        </h1>
      </div>

      {gift.message && (
        <blockquote
          className="mt-8 rounded-[28px] bg-white p-8 text-center shadow-sm"
          data-testid="gift-message"
        >
          <p className="font-display text-2xl leading-snug text-ui-fg-base whitespace-pre-line">
            &ldquo;{gift.message}&rdquo;
          </p>
        </blockquote>
      )}

      {(gift.box || gift.items.length > 0) && (
        <section className="mt-8">
          <h2 className="text-large-semi text-center mb-4">Lo que hay adentro</h2>
          <ul className="flex flex-col gap-3" data-testid="gift-items">
            {gift.items.map((item, i) => (
              <li
                key={i}
                className="flex items-center gap-4 rounded-2xl bg-white p-3"
              >
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-ui-bg-subtle">
                  {item.thumbnail && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.thumbnail}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>
                <div className="flex flex-col">
                  <span className="text-base-semi">{item.title}</span>
                  {item.quantity > 1 && (
                    <span className="text-small-regular text-ui-fg-subtle">
                      {item.quantity} unidades
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-10 flex flex-col items-center gap-3 text-center">
        <p className="text-ui-fg-subtle">
          RegalarIA te ayuda a encontrar el regalo justo, sin complicaciones.
        </p>
        <LocalizedClientLink href="/" className="brand-btn">
          Conocé RegalarIA
        </LocalizedClientLink>
      </div>
    </main>
  )
}
