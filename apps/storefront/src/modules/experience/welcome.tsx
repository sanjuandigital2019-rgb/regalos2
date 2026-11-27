"use client"

import { useRouter } from "next/navigation"
import { useParams } from "next/navigation"
import { useEffect, useState } from "react"

import Chispa from "@modules/guide/chispa"
import { useSound } from "./sound"

const KEY = "regalaria-bienvenida"

/**
 * La bienvenida de Chispita al entrar por primera vez: pregunta si querés la experiencia con
 * música y si querés que te ayude a elegir. Se muestra una sola vez.
 */
export default function Welcome() {
  const [step, setStep] = useState<0 | 1 | 2>(0)
  const [leaving, setLeaving] = useState(false)
  const sound = useSound()
  const router = useRouter()
  const { countryCode } = useParams<{ countryCode: string }>()

  useEffect(() => {
    let seen = false
    try {
      seen = !!window.localStorage.getItem(KEY)
    } catch {}
    if (seen) return
    const id = setTimeout(() => setStep(1), 900)
    return () => clearTimeout(id)
  }, [])

  const close = () => {
    try {
      window.localStorage.setItem(KEY, "1")
    } catch {}
    setLeaving(true)
    setTimeout(() => setStep(0), 450)
  }

  useEffect(() => {
    if (!step) return
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close()
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [step])

  if (!step) return null

  return (
    <div
      className={`fixed inset-0 z-[60] flex items-end justify-center bg-[rgba(26,2,21,0.55)] p-4 backdrop-blur-sm transition-opacity duration-500 xsmall:items-center ${leaving ? "opacity-0" : "opacity-100"}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="bienvenida-titulo"
    >
      <div className="xp-pop relative w-full max-w-md overflow-hidden rounded-[32px] bg-[#2a0322] p-7 text-[var(--brand-ivory)] shadow-[0_40px_90px_-30px_rgba(0,0,0,0.8)] ring-1 ring-[rgba(254,194,3,0.25)]">
        <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-[rgba(254,194,3,0.18)] blur-3xl" aria-hidden />
        <div className="absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-[rgba(179,71,127,0.35)] blur-3xl" aria-hidden />
        <button type="button" onClick={close} aria-label="Cerrar" className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full text-[rgba(245,230,210,0.6)] hover:bg-[rgba(245,230,210,0.1)]">
          ✕
        </button>
        <div className="relative flex flex-col items-center gap-5 text-center">
          <div className="xp-float relative">
            <div className="absolute inset-0 scale-150 rounded-full bg-[rgba(254,194,3,0.35)] blur-2xl" aria-hidden />
            <Chispa size={110} className="relative" />
          </div>
          {step === 1 ? (
            <div key="1" className="xp-fade flex flex-col gap-4">
              <h2 id="bienvenida-titulo" className="font-serif-xp text-4xl font-semibold leading-tight">
                ¡Hola! Soy <span className="xp-gold-text">Chispita</span>
              </h2>
              <p className="text-[rgba(245,230,210,0.82)]">Te voy a acompañar a encontrar el regalo justo, rápido y sin vueltas. ¿Querés vivir la experiencia con música?</p>
              <div className="mt-1 grid gap-3">
                <button
                  type="button"
                  onClick={() => {
                    sound.enable()
                    setStep(2)
                  }}
                  className="flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-[linear-gradient(135deg,#ffe27a,#fec203_45%,#e0a800)] px-6 font-bold text-[#3a0230] shadow-[0_14px_30px_-12px_rgba(254,194,3,0.65)]"
                >
                  ♪ Sí, con música
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.markAsked()
                    setStep(2)
                  }}
                  className="min-h-[48px] rounded-full border border-[rgba(245,230,210,0.3)] px-6 font-semibold text-[rgba(245,230,210,0.85)] hover:bg-[rgba(245,230,210,0.06)]"
                >
                  Sin sonido
                </button>
              </div>
            </div>
          ) : (
            <div key="2" className="xp-fade flex flex-col gap-4">
              <h2 id="bienvenida-titulo" className="font-serif-xp text-4xl font-semibold leading-tight">¿Te ayudo a elegir?</h2>
              <p className="text-[rgba(245,230,210,0.82)]">Mirá los combos listos para regalar, o armamos juntos la caja: yo te recomiendo el tamaño y la ordeno con vos.</p>
              <div className="mt-1 grid gap-3">
                <button
                  type="button"
                  onClick={() => {
                    sound.play("sparkle")
                    close()
                    router.push(`/${countryCode ?? "ar"}/experiencia`)
                  }}
                  className="flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-[linear-gradient(135deg,#ffe27a,#fec203_45%,#e0a800)] px-6 font-bold text-[#3a0230]"
                >
                  Sí, ayudame a armarlo ✨
                </button>
                <button
                  type="button"
                  onClick={() => {
                    close()
                    document.getElementById("combos")?.scrollIntoView({ behavior: "smooth" })
                  }}
                  className="min-h-[48px] rounded-full border border-[rgba(245,230,210,0.3)] px-6 font-semibold text-[rgba(245,230,210,0.85)] hover:bg-[rgba(245,230,210,0.06)]"
                >
                  Primero quiero ver los combos
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
