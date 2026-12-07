"use client"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { BrandLogo } from "@modules/common/components/logo"
import { useSound } from "./sound"
import { useXp, XpProvider } from "./state"
import StepCaja from "./step-caja"
import StepDedicatoria from "./step-dedicatoria"
import StepElegir from "./step-elegir"
import StepListo from "./step-listo"
import StepPago from "./step-pago"
import StepViaje from "./step-viaje"
import { GoldDust, StepBar } from "./ui"

const STEPS = {
  elegir: StepElegir,
  caja: StepCaja,
  dedicatoria: StepDedicatoria,
  viaje: StepViaje,
  pago: StepPago,
  listo: StepListo,
}

function Inner() {
  const { s, go } = useXp()
  const sound = useSound()
  const Current = STEPS[s.step]
  return (
    <div className="xp-theatre relative min-h-screen overflow-hidden">
      <GoldDust />
      <header className="relative z-10 border-b border-[rgba(245,230,210,0.08)]">
        <div className="content-container flex flex-col gap-4 py-4 small:flex-row small:items-center small:gap-10">
          <div className="flex items-center justify-between gap-4">
            <LocalizedClientLink href="/" aria-label="Volver al inicio" className="shrink-0">
              <BrandLogo height={30} tone="marfil" className="h-[30px] w-auto" />
            </LocalizedClientLink>
            <button
              type="button"
              onClick={sound.toggle}
              className="rounded-full border border-[rgba(245,230,210,0.2)] px-3 py-1.5 text-xs font-semibold text-[rgba(245,230,210,0.8)] small:hidden"
            >
              {sound.enabled ? "♪ Música" : "Sin música"}
            </button>
          </div>
          <div className="flex-1">
            <StepBar step={s.step} reached={s.reached} onGo={(to) => go(!s.items.length && (to === "dedicatoria" || to === "caja") ? "elegir" : to)} />
          </div>
        </div>
      </header>
      <main className="content-container relative z-10 py-8 small:py-10">
        <div key={s.step} className="xp-fade">
          <Current />
        </div>
      </main>
    </div>
  )
}

/** La experiencia completa: elegir, armar la caja en 3D, la dedicatoria, el viaje y el pago */
export default function ExperienceFlow({ combo, forMe }: { combo?: string; forMe?: boolean }) {
  return (
    <XpProvider initialCombo={combo} forMe={forMe}>
      <Inner />
    </XpProvider>
  )
}
