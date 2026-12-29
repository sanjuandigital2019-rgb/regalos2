import { Metadata } from "next"

import LocalizedClientLink from "@modules/common/components/localized-client-link"

export const metadata: Metadata = {
  title: "Atención al cliente | RegalarIA",
  description: "Ayuda con tus pedidos, pagos, entregas y devoluciones.",
}

const Question = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="flex flex-col gap-y-2">
    <h2 className="text-large-semi">{title}</h2>
    <p>{children}</p>
  </section>
)

export default function ContactPage() {
  const contact = process.env.CONTACT_EMAIL?.trim()
  return (
    <div className="content-container flex max-w-3xl flex-col gap-y-8 py-12 text-base-regular">
      <h1 className="text-2xl-semi">Atención al cliente</h1>
      <Question title="¿Cómo va mi pedido?">
        Miralo en{" "}
        <LocalizedClientLink href="/account/orders" className="underline">
          Mi cuenta, Pedidos
        </LocalizedClientLink>
        .
      </Question>
      <Question title="Pagué y no veo el pedido">
        No vuelvas a pagar. El pedido se confirma solo cuando Mercado Pago nos avisa, y puede tardar unos minutos.
      </Question>
      <Question title="Cambios y devoluciones">
        Las condiciones están en los{" "}
        <LocalizedClientLink href="/terminos" className="underline">
          Términos de uso
        </LocalizedClientLink>
        .{contact ? " Para pedir una devolución, escribinos con el número de pedido." : ""}
      </Question>
      {contact && (
        <Question title="Escribinos">
          <a href={`mailto:${contact}`} className="underline">
            {contact}
          </a>
        </Question>
      )}
    </div>
  )
}
