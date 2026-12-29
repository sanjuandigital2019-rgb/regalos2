import { Metadata } from "next"

import LocalizedClientLink from "@modules/common/components/localized-client-link"

export const metadata: Metadata = {
  title: "Términos de uso | RegalarIA",
  description: "Cómo funcionan las compras, los pagos y las entregas en RegalarIA.",
}

const ITEMS = [
  {
    title: "Compras y precios",
    text: "Los precios están en pesos argentinos. El costo de envío se calcula con tu dirección y se muestra antes de pagar. Algunos productos se venden solo dentro de una caja de regalo.",
  },
  {
    title: "Pagos",
    text: "Se paga con Mercado Pago. Al confirmar, reservamos los productos por 30 minutos; si el pago no se completa en ese plazo, el pedido vence. Si el pago entra tarde y ya no hay stock, te devolvemos el dinero.",
  },
  {
    title: "Entregas",
    text: "Entregamos en las zonas, días y franjas que muestra la tienda al cargar la dirección. Revisá la dirección y el teléfono de quien recibe: los usamos para llevar el regalo.",
  },
  {
    title: "Arrepentimiento y devoluciones",
    text: "Según la Ley de Defensa del Consumidor, podés arrepentirte de una compra a distancia dentro de los 10 días corridos desde la entrega o desde la compra, lo último que ocurra, salvo las excepciones que marca la ley.",
  },
  {
    title: "Bebidas alcohólicas",
    text: "La venta de alcohol está prohibida a menores de 18 años. Al comprar una bebida alcohólica declarás ser mayor de edad.",
  },
  {
    title: "Ayuda con inteligencia artificial",
    text: "Las sugerencias de regalos y dedicatorias pueden tener errores. Leelas antes de usarlas: el texto final lo decidís vos.",
  },
]

export default function TermsPage() {
  return (
    <div className="content-container flex max-w-3xl flex-col gap-y-8 py-12 text-base-regular">
      <header className="flex flex-col gap-y-2">
        <h1 className="text-2xl-semi">Términos de uso</h1>
        <p className="text-ui-fg-subtle">
          Valen para la tienda web y la app de RegalarIA. Última actualización: 29 de diciembre de 2026.
        </p>
      </header>
      {ITEMS.map((item) => (
        <section key={item.title} className="flex flex-col gap-y-2">
          <h2 className="text-large-semi">{item.title}</h2>
          <p>{item.text}</p>
        </section>
      ))}
      <p>
        Cómo cuidamos tus datos está en la{" "}
        <LocalizedClientLink href="/privacidad" className="underline">
          Política de privacidad
        </LocalizedClientLink>
        .
      </p>
    </div>
  )
}
