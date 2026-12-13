"use client"

import { useParams, useRouter } from "next/navigation"
import { useEffect, useState } from "react"

import { useXp } from "./state"
import { ChispitaSays, GiftThumb, GoldButton } from "./ui"

const CONFETTI = ["#fec203", "#f5e6d2", "#b3477f", "#ffe08a", "#ffffff"]

function Confetti() {
  const [bits, setBits] = useState<{ l: number; d: number; c: string; r: number; s: number }[]>([])
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    setBits(Array.from({ length: 70 }, (_, i) => ({ l: Math.random() * 100, d: Math.random() * 0.8, c: CONFETTI[i % CONFETTI.length], r: Math.random() * 360, s: 6 + Math.random() * 8 })))
  }, [])
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      {bits.map((b, i) => (
        <span
          key={i}
          className="xp-confetti absolute top-[-20px] block"
          style={{ left: `${b.l}%`, width: b.s, height: b.s * 0.45, background: b.c, animationDelay: `${b.d}s`, transform: `rotate(${b.r}deg)` }}
        />
      ))}
    </div>
  )
}

/** La caja ya está en el carrito: se paga desde ahí, o se arma otra */
export default function StepListo() {
  const { s, startOver } = useXp()
  const added = s.added
  const router = useRouter()
  const { countryCode } = useParams<{ countryCode: string }>()
  return (
    <div className="flex flex-col items-center gap-8 pb-24 text-center">
      <Confetti />
      <ChispitaSays
        text={
          added?.to
            ? `¡Listo! La caja para ${added.to} ya está en tu carrito. En el carrito elegís el día y la franja de entrega, y pagás.`
            : "¡Listo! Tu caja ya está en el carrito. En el carrito elegís el día y la franja de entrega, y pagás."
        }
      />
      {added && (
        <div className="xp-rise flex flex-col items-center gap-3 rounded-[28px] border border-[rgba(254,194,3,0.35)] bg-[rgba(254,194,3,0.07)] px-8 py-6">
          <div className="flex -space-x-3">
            {added.items.slice(0, 5).map((h, k) => (
              <GiftThumb key={`${h}-${k}`} handle={h} size={52} className="ring-2 ring-[#2a0322]" />
            ))}
          </div>
          <h2 className="font-serif-xp text-3xl italic">{added.name}</h2>
          <p className="text-sm text-[rgba(245,230,210,0.75)]">
            Cuando la entreguemos, la tarjeta lleva un QR que le abre la dedicatoria a quien la recibe.
          </p>
        </div>
      )}
      <div className="flex w-full max-w-md flex-col gap-3">
        <GoldButton onClick={() => router.push(`/${countryCode ?? "ar"}/cart`)}>
          Ir al carrito y pagar <span aria-hidden>→</span>
        </GoldButton>
        <GoldButton variant="ghost" onClick={startOver}>
          + Armar otra caja
        </GoldButton>
      </div>
    </div>
  )
}
