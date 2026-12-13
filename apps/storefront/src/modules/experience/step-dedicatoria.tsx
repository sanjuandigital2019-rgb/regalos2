"use client"

import { useState } from "react"

import { Category, improveLetter, Tone, writeLetter } from "./ai"
import { giftByHandle, letterLimit } from "./catalog"
import { LETTER_FONTS, LetterPaper, useHandwriting, WaxSeal } from "./letter"
import { useSound } from "./sound"
import { useXp } from "./state"
import { ChispitaSays, GoldButton } from "./ui"

const CATEGORIES: { id: Category; name: string; icon: string }[] = [
  { id: "amor", name: "Amor", icon: "♥" },
  { id: "amistad", name: "Amistad", icon: "✿" },
  { id: "trabajo", name: "Trabajo", icon: "✦" },
]
const TONES: { id: Tone; name: string }[] = [
  { id: "emotiva", name: "Emotivo" },
  { id: "corta", name: "Corto" },
  { id: "divertida", name: "Divertido" },
]

const input =
  "w-full rounded-2xl border border-[rgba(245,230,210,0.18)] bg-[rgba(245,230,210,0.06)] px-4 py-3 text-[15px] text-[var(--brand-ivory)] placeholder:text-[rgba(245,230,210,0.4)] outline-none focus:border-[var(--brand-accent)]"

export default function StepDedicatoria() {
  const { s, set, next } = useXp()
  const sound = useSound()
  const L = s.letter
  const setL = (patch: Partial<typeof L>) => set({ letter: { ...L, ...patch } })
  const [tone, setTone] = useState<Tone>("emotiva")
  const [category, setCategory] = useState<Category | null>(null)
  const [thinking, setThinking] = useState<"" | "escribir" | "mejorar">("")
  const [note, setNote] = useState("")
  const [sealing, setSealing] = useState(false)
  const hand = useHandwriting(() => sound.play("write"))
  const shown = hand.value ?? L.text
  const limit = letterLimit(s.box, L.to, L.from)
  const tooLong = L.text.trim().length > limit

  async function aiWrite() {
    setThinking("escribir")
    setNote("")
    const r = await writeLetter({ to: L.to, from: L.from, tone, category: category ?? "amistad", items: s.items.map((h) => giftByHandle(h)?.short ?? h) })
    setThinking("")
    if (!r.ai) setNote("Te la escribí con mis frases de siempre: la IA no respondió ahora.")
    hand.write(r.text, (t) => setL({ text: t }))
  }

  async function aiImprove(from?: string) {
    const base = (from ?? L.text).trim()
    if (!base) return
    setThinking("mejorar")
    setNote("")
    const r = await improveLetter({ text: base, to: L.to, tone, category: category ?? "amistad" })
    setThinking("")
    if (!r.ai) setNote("La ordené un poquito: la IA no respondió ahora.")
    hand.write(r.text, (t) => setL({ text: t }))
  }

  async function seal() {
    setSealing(true)
    sound.play("seal")
    await new Promise((r) => setTimeout(r, 1400))
    next()
  }

  const chispa = L.text
      ? "¡Qué lindo queda a mano! Si querés, lo mejoro. La tarjeta lleva un QR que le abre esta dedicatoria a quien la recibe."
      : category
        ? "¡Buena elección! Ahora decime cómo lo querés: emotivo, corto o divertido, y te la escribo. O escribila vos y mirá cómo aparece a mano."
        : "Contame qué querés transmitir: amor, amistad o algo del trabajo. Con eso te ayudo a escribirla, o escribila vos y mirá cómo aparece a mano."

  return (
    <div className="grid gap-8 pb-10 small:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] small:items-start">
      <div className={`relative transition-all duration-700 ${sealing ? "scale-[0.82] opacity-0 [transform:perspective(900px)_rotateX(70deg)_scale(0.6)]" : ""}`}>
        <LetterPaper to={L.to} from={L.from} text={shown} font={L.font} caret={hand.writing} />
      </div>
      {sealing && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center">
          <div className="xp-pop flex flex-col items-center gap-4">
            <WaxSeal size={150} className="drop-shadow-[0_20px_30px_rgba(0,0,0,0.5)]" />
            <p className="font-serif-xp text-3xl italic text-[var(--brand-ivory)]">Carta cerrada</p>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-5">
        <ChispitaSays text={chispa} />
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[rgba(245,230,210,0.6)]">
            Para
            <input className={input} value={L.to} maxLength={40} placeholder="Nombre" onChange={(e) => setL({ to: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[rgba(245,230,210,0.6)]">
            De
            <input className={input} value={L.from} maxLength={40} placeholder="Tu nombre" onChange={(e) => setL({ from: e.target.value })} />
          </label>
        </div>
        <label className="flex flex-col gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[rgba(245,230,210,0.6)]">
          Tu mensaje
          <textarea
            className={`${input} min-h-[130px] resize-y normal-case tracking-normal`}
            value={shown}
            maxLength={limit}
            disabled={hand.writing}
            placeholder="Escribí acá…"
            onChange={(e) => {
              sound.play("write")
              setL({ text: e.target.value })
            }}
          />
          <span className="self-end text-[11px] normal-case tracking-normal text-[rgba(245,230,210,0.45)]">{shown.length} / {limit}</span>
          {tooLong && (
            <span role="alert" className="text-[12px] normal-case tracking-normal text-[#ffb4a6]">
              No entra en la tarjeta: acortala un poco.
            </span>
          )}
        </label>

        <div className="flex flex-col gap-4 rounded-[24px] xp-glass p-4">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[rgba(245,230,210,0.6)]">1 · ¿Qué querés transmitir?</span>
          <div className="grid grid-cols-3 gap-2">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  sound.play("tap")
                  setCategory(c.id)
                }}
                aria-pressed={category === c.id}
                className={`flex flex-col items-center gap-1 rounded-2xl py-3 text-sm font-bold transition ${category === c.id ? "bg-[var(--brand-accent)] text-[#3a0230] shadow-[0_10px_24px_-12px_rgba(254,194,3,0.7)]" : "bg-[rgba(245,230,210,0.06)] ring-1 ring-[rgba(245,230,210,0.16)] hover:bg-[rgba(245,230,210,0.12)]"}`}
              >
                <span className="text-xl" aria-hidden>
                  {c.icon}
                </span>
                {c.name}
              </button>
            ))}
          </div>
          <div className={`flex flex-col gap-3 transition ${category ? "" : "pointer-events-none opacity-40"}`} aria-disabled={!category}>
            <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[rgba(245,230,210,0.6)]">2 · ¿Cómo lo querés?</span>
            <div className="grid grid-cols-3 gap-2">
              {TONES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTone(t.id)}
                  aria-pressed={tone === t.id}
                  className={`rounded-full py-2 text-sm font-semibold ${tone === t.id ? "bg-[var(--brand-ivory)] text-[var(--brand-primary)]" : "text-[rgba(245,230,210,0.8)] ring-1 ring-[rgba(245,230,210,0.2)]"}`}
                >
                  {t.name}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <GoldButton variant="ghost" onClick={() => aiImprove()} disabled={!category || !L.text.trim() || !!thinking || hand.writing}>
                {thinking === "mejorar" ? "Mejorando…" : "✨ Mejorala"}
              </GoldButton>
              <GoldButton onClick={aiWrite} disabled={!category || !!thinking || hand.writing}>
                {thinking === "escribir" ? "Escribiendo…" : "✍ Escribímela"}
              </GoldButton>
            </div>
          </div>
          {note && <p className="text-xs text-[rgba(245,230,210,0.6)]">{note}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[rgba(245,230,210,0.6)]">Letra</span>
          {LETTER_FONTS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setL({ font: f.id })}
              aria-pressed={L.font === f.id}
              className={`rounded-full px-4 py-1.5 text-lg ${f.className} ${L.font === f.id ? "bg-[var(--brand-ivory)] text-[var(--brand-primary)]" : "text-[rgba(245,230,210,0.85)] ring-1 ring-[rgba(245,230,210,0.2)]"}`}
            >
              {f.name}
            </button>
          ))}
        </div>

        <GoldButton onClick={seal} disabled={!L.text.trim() || tooLong || hand.writing || sealing}>
          Cerrar la carta y armar la caja <span aria-hidden>→</span>
        </GoldButton>
        {!L.text.trim() && (
          <button type="button" onClick={next} className="-mt-2 text-sm font-semibold text-[rgba(245,230,210,0.6)] hover:text-[var(--brand-ivory)]">
            Seguir sin dedicatoria
          </button>
        )}
      </div>
    </div>
  )
}
