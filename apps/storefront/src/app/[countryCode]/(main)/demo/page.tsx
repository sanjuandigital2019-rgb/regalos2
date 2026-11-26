import { Metadata } from "next"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Chispa from "@modules/guide/chispa"
import { RECORRIDOS } from "@modules/demo/recorridos"

export const metadata: Metadata = {
  title: "Demo: así funciona RegalarIA",
  description: "Tres recorridos completos para probar: elegir, armar la caja, dedicatoria, pago, envío con Todo Envío o retiro, y el QR del regalo.",
}

const TONES = [
  "bg-[var(--brand-primary)] text-[var(--brand-ivory)]",
  "bg-[var(--brand-accent)] text-[var(--brand-primary)]",
  "bg-[var(--brand-stone)] text-[var(--brand-ink)]",
]

export default function DemoIndexPage() {
  return (
    <>
      <section className="brand-plum">
        <div className="content-container grid items-center gap-8 py-14 small:grid-cols-[1fr_auto] small:py-20">
          <div className="flex flex-col gap-4">
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--brand-accent)]">Demo en vivo</span>
            <h1 className="max-w-[18ch] font-display text-4xl leading-tight text-[var(--brand-ivory)] small:text-6xl">
              Así funciona <span className="text-[var(--brand-accent)]">RegalarIA</span>, de punta a punta.
            </h1>
            <p className="max-w-xl text-[rgba(245,230,210,0.82)]">
              Tres recorridos completos para tocar: desde que elegís hasta que el regalo llega, con envío por Todo Envío o retiro
              en el punto. Cada paso explica qué ve el comprador y qué pasa por detrás.
            </p>
          </div>
          <Chispa size={170} className="brand-float hidden small:block" />
        </div>
      </section>

      <section className="content-container grid gap-5 py-12 small:grid-cols-3 small:py-16">
        {RECORRIDOS.map((r, n) => (
          <LocalizedClientLink
            key={r.id}
            href={`/demo/${r.id}`}
            className="group flex flex-col overflow-hidden rounded-[28px] border border-ui-border-base bg-white transition hover:-translate-y-1 hover:shadow-[0_30px_50px_-30px_rgba(43,10,36,0.45)]"
          >
            <div className={`flex flex-col gap-2 p-6 ${TONES[n % TONES.length]}`}>
              <span className="text-xs font-semibold uppercase tracking-[0.16em] opacity-70">Opción {n + 1}</span>
              <span className="font-display text-2xl leading-tight">{r.name}</span>
              <span className="text-sm opacity-80">{r.tagline}</span>
            </div>
            <div className="flex flex-1 flex-col gap-4 p-6">
              <p className="text-sm text-ui-fg-subtle">{r.summary}</p>
              <ul className="flex flex-wrap gap-2">
                {r.highlights.map((h) => (
                  <li key={h} className="rounded-full bg-[var(--brand-stone)] px-3 py-1 text-xs">
                    {h}
                  </li>
                ))}
              </ul>
              <span className="mt-auto inline-flex items-center gap-2 text-sm font-semibold text-[var(--brand-primary)]">
                Empezar · {r.steps.length} pasos <span className="transition group-hover:translate-x-1">→</span>
              </span>
            </div>
          </LocalizedClientLink>
        ))}
      </section>

      <section className="content-container pb-16">
        <div className="grid gap-4 rounded-[28px] bg-[var(--brand-stone)] p-6 small:grid-cols-3 small:p-8">
          <div>
            <div className="font-display text-xl">Envíos con Todo Envío</div>
            <p className="mt-1 text-sm text-ui-fg-subtle">
              El costo sale del recorrido real: hasta 3 km precio fijo; después $800 por km de día y $900 de noche. Seguimiento en vivo y
              código de entrega.
            </p>
          </div>
          <div>
            <div className="font-display text-xl">O lo pasás a buscar</div>
            <p className="mt-1 text-sm text-ui-fg-subtle">Elegís en el mapa el punto que tiene todo, sin costo de envío, y retirás con un código.</p>
          </div>
          <div>
            <div className="font-display text-xl">Todo es de ejemplo</div>
            <p className="mt-1 text-sm text-ui-fg-subtle">
              Productos, puntos, direcciones y el monto del envío gratis son de muestra. No se cobra ni se crea ningún envío real.
            </p>
          </div>
        </div>
      </section>
    </>
  )
}
