"use client"

import { useEffect, useState } from "react"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import BoxStage from "./box3d/box-stage"
import DateForm from "./date-form"
import { giftUrl, qrDataUrl } from "./gift-link"
import { useDates } from "./local"
import { useXp } from "./state"
import { ChispitaSays, GoldButton } from "./ui"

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

export default function StepListo() {
  const { s } = useXp()
  const [dates] = useDates()
  const [links, setLinks] = useState<{ id: string; url: string; qr: string }[]>([])
  const [saved, setSaved] = useState(0)
  const boxes = s.paid
  const first = boxes[0]
  const to = boxes.length === 1 ? first.letter.to.trim() : ""

  useEffect(() => {
    void (async () => {
      const list = await Promise.all(
        s.paid.map(async (b) => {
          const L = b.letter
          const url = await giftUrl({ t: L.to, f: L.from, m: L.text, ft: L.font, i: b.items, b: b.box, fi: b.finish, r: b.ribbon, a: L.audioSeconds ? Math.round(L.audioSeconds) : undefined })
          return { id: b.id, url, qr: await qrDataUrl(url) }
        })
      )
      setLinks(list)
    })()
  }, [s.paid])

  return (
    <div className="flex flex-col gap-10 pb-16">
      <Confetti />
      <div className="grid items-center gap-8 small:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-5">
          <span className="w-fit rounded-full bg-[rgba(254,194,3,0.14)] px-4 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-[var(--brand-accent)]">Pedido {s.orderCode ?? "RG-DEMO"}</span>
          <h1 className="font-serif-xp text-5xl font-semibold leading-[1.02] small:text-7xl">
            <span className="xp-gold-text">¡Listo!</span>
            <br />
            {boxes.length > 1 ? `Tus ${boxes.length} regalos ya están en camino.` : s.forMe ? "Tu regalo ya viene hacia vos." : `Tu regalo ya viaja${to ? ` hacia ${to}` : ""}.`}
          </h1>
          <p className="max-w-md text-lg text-[rgba(245,230,210,0.78)]">
            Ya está armado y cerrado, y sale {s.day === "hoy" ? "hoy" : "mañana"} con Todo Envío. Te avisamos por correo en cada paso, y cuando llegue también.
          </p>
          <div className="flex flex-wrap gap-3">
            <LocalizedClientLink href="/mi-regalaria" className="inline-flex min-h-[48px] items-center rounded-full bg-[linear-gradient(135deg,#ffe27a,#fec203_45%,#e0a800)] px-6 font-bold text-[#3a0230]">
              Ir a Mi RegalarIA →
            </LocalizedClientLink>
            <LocalizedClientLink href="/" className="inline-flex min-h-[48px] items-center rounded-full border border-[rgba(245,230,210,0.35)] px-6 font-bold">
              Volver al inicio
            </LocalizedClientLink>
          </div>
        </div>
        <div className="relative h-[340px] small:h-[420px]">
          {first && <BoxStage className="h-full w-full" config={{ box: first.box, finish: first.finish, ribbon: first.ribbon, filling: first.filling }} tied />}
        </div>
      </div>

      {links.map((l, k) => (
        <section key={l.id} className="grid gap-6 rounded-[32px] xp-glass p-6 small:grid-cols-[220px_minmax(0,1fr)] small:items-center small:p-8" aria-label="Así lo recibe">
          <div className="mx-auto rounded-3xl bg-[var(--brand-ivory)] p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={l.qr} alt="QR del regalo" width={188} height={188} />
          </div>
          <div className="flex flex-col gap-3">
            <h2 className="font-serif-xp text-3xl italic">
              {links.length > 1 ? `Caja ${k + 1}${boxes[k]?.letter.to ? `: para ${boxes[k].letter.to}` : ""}` : "Así lo va a recibir"}
            </h2>
            <p className="text-[rgba(245,230,210,0.78)]">
              La tarjeta lleva este QR. Al escanearlo se abre la caja en 3D y aparece tu carta escrita a mano{boxes[k]?.letter.audioUrl ? ", con tu mensaje de voz" : ""}. Sin precios.
            </p>
            <div className="flex flex-wrap gap-3">
              <a href={l.url} target="_blank" rel="noreferrer" className="inline-flex min-h-[44px] items-center rounded-full bg-[var(--brand-ivory)] px-5 text-sm font-bold text-[var(--brand-primary)]">
                Ver cómo lo abre ↗
              </a>
              <span className="self-center text-xs text-[rgba(245,230,210,0.55)]">O escanealo con tu celular</span>
            </div>
          </div>
        </section>
      ))}

      <section className="grid gap-6 rounded-[32px] border border-[rgba(254,194,3,0.25)] bg-[rgba(254,194,3,0.05)] p-6 small:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] small:p-8" aria-label="Fechas importantes">
        <div className="flex flex-col gap-4">
          <h2 className="font-serif-xp text-4xl italic leading-tight">Que ninguna fecha importante te agarre sin regalo</h2>
          <ChispitaSays text="En RegalarIA también te queremos acompañar en esos momentos. Guardá los cumpleaños y aniversarios de la gente que querés, y te aviso unos días antes con ideas listas para regalar." />
          {saved > 0 && (
            <p className="xp-pop rounded-2xl bg-[rgba(254,194,3,0.14)] p-3 text-sm text-[var(--brand-accent)]">
              ¡Guardada! Ya tenés {dates.length} fecha{dates.length === 1 ? "" : "s"} en tu calendario.{" "}
              <LocalizedClientLink href="/mi-regalaria" className="font-bold underline">
                Ver el calendario
              </LocalizedClientLink>
            </p>
          )}
        </div>
        <DateForm defaultPerson={s.forMe ? "" : to} onSaved={() => setSaved((n) => n + 1)} />
      </section>

      <div className="flex justify-center">
        <GoldButton variant="ghost" onClick={() => (window.location.href = window.location.pathname)}>
          Armar otro regalo
        </GoldButton>
      </div>
    </div>
  )
}
