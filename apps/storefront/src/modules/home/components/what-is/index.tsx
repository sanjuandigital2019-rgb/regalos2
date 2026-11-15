import Chispa from "@modules/guide/chispa"

const PILLARS = [
  {
    title: "Regalar bien, sin complicaciones",
    text: "Te guiamos de la idea a la puerta: vos elegís, nosotros nos ocupamos del resto.",
  },
  {
    title: "Compra rápida y buenas recomendaciones",
    text: "Contanos para quién es y te sugerimos lo que mejor le queda, con stock y dentro de tu presupuesto.",
  },
  {
    title: "Entrega confiable",
    text: "Sale del punto aliado más cercano, en el día y la franja que elijas, y te avisamos cuando llegó.",
  },
  {
    title: "Una experiencia cálida",
    text: "Dedicatoria, tarjeta y un QR para que quien recibe el regalo lea tu mensaje. Sin presión ni vueltas.",
  },
]

const STEPS = [
  "Elegí tu camino: ya, con ayuda o explorando.",
  "Elegí un producto o armá una caja.",
  "Escribí la dedicatoria, o dejá que la IA te ayude.",
  "Pagá y elegí cuándo se entrega.",
  "Quien recibe el regalo escanea el QR y lee tu mensaje.",
]

/** «¿Qué es RegalarIA?» y cómo funciona, en cuatro ideas y cinco pasos. */
const WhatIs = () => {
  return (
    <section className="w-full border-t border-ui-border-base" data-testid="what-is">
      <div className="content-container py-16 small:py-24 flex flex-col gap-16">
        <div className="grid gap-10 small:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] small:items-center">
          <div className="flex flex-col gap-4">
            <span className="brand-eyebrow">¿Qué es RegalarIA?</span>
            <h2 className="font-display text-3xl small:text-5xl leading-tight">
              Regalos con inteligencia, entregados en la puerta.
            </h2>
            <p className="text-ui-fg-subtle text-large-regular max-w-md">
              Una tienda que te ayuda a encontrar, armar y enviar el regalo justo. El cariño lo ponés vos; la
              eficiencia, nosotros.
            </p>
            <Chispa size={72} className="mt-2" />
          </div>
          <ul className="grid gap-4 small:grid-cols-2">
            {PILLARS.map((p) => (
              <li key={p.title} className="rounded-2xl bg-[var(--brand-primary-soft)] p-5">
                <h3 className="text-large-semi">{p.title}</h3>
                <p className="mt-1 text-ui-fg-subtle text-small-regular">{p.text}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col gap-6">
          <h2 className="font-display text-3xl">Cómo funciona</h2>
          <ol className="grid gap-4 small:grid-cols-5">
            {STEPS.map((step, i) => (
              <li key={step} className="flex gap-3 small:flex-col">
                <span
                  aria-hidden
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--brand-primary)] font-semibold text-white"
                >
                  {i + 1}
                </span>
                <p className="text-small-regular text-ui-fg-base">{step}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}

export default WhatIs
