"use client"

import { useCallback, useEffect, useRef, useState } from "react"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Chispa from "@modules/guide/chispa"
import { recorridoById, ScreenId } from "./recorridos"
import { DemoProvider } from "./state"
import { AsistenteScreen, BoxScreen, CaminosScreen, CartScreen, CatalogScreen, RegaloYaScreen, WelcomeScreen } from "./screens-elegir"
import { DeliveryScreen, LoginScreen, PayScreen, PersonalizeScreen, PickupChoiceScreen } from "./screens-comprar"
import { AfterScreen, OpsScreen, PickupReadyScreen, RecipientScreen, TrackingScreen } from "./screens-despues"

const SCREENS: Record<ScreenId, React.ComponentType> = {
  welcome: WelcomeScreen,
  caminos: CaminosScreen,
  catalog: CatalogScreen,
  regaloYa: RegaloYaScreen,
  asistente: AsistenteScreen,
  box: BoxScreen,
  cart: CartScreen,
  personalize: PersonalizeScreen,
  login: LoginScreen,
  delivery: DeliveryScreen,
  pickupChoice: PickupChoiceScreen,
  pay: PayScreen,
  ops: OpsScreen,
  tracking: TrackingScreen,
  pickupReady: PickupReadyScreen,
  recipient: RecipientScreen,
  after: AfterScreen,
}

/** Recorrido guiado: a la izquierda el paso explicado, a la derecha la pantalla de la tienda para tocar. */
export default function DemoPlayer({ id }: { id: string }) {
  const recorrido = recorridoById(id)!
  const [i, setI] = useState(0)
  const top = useRef<HTMLDivElement>(null)
  const total = recorrido.steps.length
  const step = recorrido.steps[i]

  const go = useCallback(
    (n: number) => {
      setI(Math.max(0, Math.min(total - 1, n)))
      top.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    },
    [total]
  )
  const next = useCallback(() => go(i + 1), [go, i])

  // Flechas del teclado para presentar
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === "INPUT" || tag === "TEXTAREA") return
      if (e.key === "ArrowRight") go(i + 1)
      if (e.key === "ArrowLeft") go(i - 1)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [go, i])

  const Current = SCREENS[step.screen]

  return (
    <DemoProvider preset={recorrido.preset} next={next}>
      <div ref={top} className="content-container scroll-mt-20 py-8 small:py-12">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <LocalizedClientLink href="/demo" className="text-sm text-ui-fg-subtle hover:text-ui-fg-base">
              ← Todas las demos
            </LocalizedClientLink>
            <h1 className="font-display text-3xl small:text-4xl">{recorrido.name}</h1>
          </div>
          <span className="rounded-full bg-[#fff1bf] px-3 py-1 text-xs font-semibold text-[var(--brand-primary)]">
            Demo: productos, puntos y pagos de ejemplo
          </span>
        </div>

        {/* Barra de pasos */}
        <div className="mb-6 flex gap-1.5" role="tablist" aria-label="Pasos del recorrido">
          {recorrido.steps.map((st, n) => (
            <button
              key={n}
              type="button"
              role="tab"
              aria-selected={n === i}
              title={`${n + 1}. ${st.title}`}
              onClick={() => go(n)}
              className={`h-2 flex-1 rounded-full transition ${n < i ? "bg-[var(--brand-primary)]" : n === i ? "bg-[var(--brand-accent)]" : "bg-[var(--brand-stone)]"}`}
            />
          ))}
        </div>

        <div className="grid gap-6 small:grid-cols-[320px_minmax(0,1fr)] small:items-start">
          <aside className="flex flex-col gap-4 small:sticky small:top-24">
            <div className="rounded-[24px] bg-[var(--brand-primary)] p-5 text-[var(--brand-ivory)]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--brand-accent)]">{step.phase}</span>
                <span className="text-xs text-[rgba(245,230,210,0.6)]">
                  {i + 1} / {total}
                </span>
              </div>
              <h2 className="mt-2 font-display text-2xl leading-tight">{step.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-[rgba(245,230,210,0.85)]">{step.text}</p>
              <Chispa size={52} className="mt-3 hidden small:block" />
            </div>
            {step.behind && (
              <div className="rounded-2xl border border-dashed border-[var(--brand-primary)] bg-white p-4 text-sm">
                <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-[var(--brand-primary)]">Qué pasa por detrás</div>
                <p className="text-ui-fg-subtle">{step.behind}</p>
              </div>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => go(i - 1)}
                disabled={i === 0}
                className="flex-1 rounded-full border border-[var(--brand-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--brand-primary)] disabled:opacity-30"
              >
                ← Anterior
              </button>
              {i < total - 1 ? (
                <button type="button" onClick={() => go(i + 1)} className="flex-1 rounded-full bg-[var(--brand-accent)] px-4 py-2.5 text-sm font-bold text-[var(--brand-primary)]">
                  Siguiente →
                </button>
              ) : (
                <LocalizedClientLink href="/demo" className="flex-1 rounded-full bg-[var(--brand-accent)] px-4 py-2.5 text-center text-sm font-bold text-[var(--brand-primary)]">
                  Ver otra demo
                </LocalizedClientLink>
              )}
            </div>
            <p className="hidden text-[11px] text-ui-fg-muted small:block">Tip para presentar: usá las flechas ← → del teclado.</p>
          </aside>

          <section aria-live="polite">
            <Current key={i} />
          </section>
        </div>
      </div>
    </DemoProvider>
  )
}
