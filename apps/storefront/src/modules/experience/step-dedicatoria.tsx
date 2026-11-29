"use client"

import { useEffect, useRef, useState } from "react"

import BoxStage, { BoxStageHandle } from "./box3d/box-stage"

import { Category, improveLetter, Tone, writeLetter } from "./ai"
import { giftByHandle } from "./catalog"
import { giftUrl, qrDataUrl } from "./gift-link"
import { LETTER_FONTS, LetterPaper, useHandwriting, useRecorder, WaxSeal } from "./letter"
import { useSound } from "./sound"
import { useXp } from "./state"
import { ChispitaSays, GoldButton, GoldDust } from "./ui"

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
  const [qr, setQr] = useState<string | null>(null)
  const [sealing, setSealing] = useState(false)
  const hand = useHandwriting(() => sound.play("write"))
  const rec = useRecorder(60)
  const shown = hand.value ?? L.text

  // El QR se rehace cuando cambia el mensaje (con una pausa, para no recalcular en cada letra)
  useEffect(() => {
    const id = setTimeout(async () => {
      const url = await giftUrl({ t: L.to, f: L.from, m: L.text, ft: L.font, i: s.items, b: s.box, fi: s.finish, r: s.ribbon, a: L.audioSeconds ? Math.round(L.audioSeconds) : undefined })
      setQr(await qrDataUrl(url))
    }, 500)
    return () => clearTimeout(id)
  }, [L.to, L.from, L.text, L.font, L.audioSeconds, s.items, s.box, s.finish, s.ribbon])

  // Cuando termina de grabar, el audio queda en la carta
  useEffect(() => {
    if (rec.state === "done" && rec.url) set({ letter: { ...L, audioUrl: rec.url, audioSeconds: rec.seconds } })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rec.state, rec.url])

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

  const [phase, setPhase] = useState<"" | "sello" | "caja" | "lista">("")
  const boxRef = useRef<BoxStageHandle>(null)
  const ran = useRef(false)

  async function seal() {
    setSealing(true)
    setPhase("sello")
    sound.play("seal")
    await new Promise((r) => setTimeout(r, 1300))
    setPhase("caja")
  }

  // La carta entra en la caja: se abre, aparecen los regalos, la mano deja el sobre, se cierra y se ata
  async function letterIntoBox() {
    const st = boxRef.current?.stage()
    if (!st || ran.current) return
    ran.current = true
    await st.wait(0.4)
    await st.untie()
    await st.open()
    await st.fillInstant(s.items)
    await st.insertLetter(L.to)
    await st.close()
    await st.tie()
    sound.play("success")
    setPhase("lista")
  }

  const chispa = rec.state === "recording"
    ? "Te escucho… hablá tranquilo, como si estuvieras frente a esa persona."
    : L.text
      ? "¡Qué lindo queda a mano! Si querés, lo mejoro, o le sumás un audio con tu voz. El QR de la tarjeta abre esta carta."
      : category
        ? "¡Buena elección! Ahora decime cómo lo querés: emotivo, corto o divertido, y te la escribo. O escribila vos y mirá cómo aparece a mano."
        : "Contame qué querés transmitir: amor, amistad o algo del trabajo. Con eso te ayudo a escribirla, o escribila vos y mirá cómo aparece a mano."

  return (
    <div className="grid gap-8 pb-10 small:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] small:items-start">
      <div className={`relative transition-all duration-700 ${sealing ? "scale-[0.82] opacity-0 [transform:perspective(900px)_rotateX(70deg)_scale(0.6)]" : ""}`}>
        <LetterPaper to={L.to} from={L.from} text={shown} font={L.font} caret={hand.writing} audioSeconds={L.audioSeconds} qr={qr} />
      </div>
      {phase === "sello" && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center">
          <div className="xp-pop flex flex-col items-center gap-4">
            <WaxSeal size={150} className="drop-shadow-[0_20px_30px_rgba(0,0,0,0.5)]" />
            <p className="font-serif-xp text-3xl italic text-[var(--brand-ivory)]">Carta sellada</p>
          </div>
        </div>
      )}
      {(phase === "caja" || phase === "lista") && (
        <div className="xp-theatre xp-fade fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 p-4" role="dialog" aria-modal="true" aria-label="Tu carta entra en la caja">
          <GoldDust />
          <h2 className="font-serif-xp relative text-center text-4xl font-semibold small:text-5xl">
            {phase === "lista" ? <span className="xp-gold-text">¡Carta guardada!</span> : "Tu carta va adentro de la caja"}
          </h2>
          <p className="relative text-center text-[rgba(245,230,210,0.75)]">
            {phase === "lista" ? "Quien lo reciba la va a encontrar al abrir el regalo." : "Mirá cómo la ponemos arriba de los regalos…"}
          </p>
          <BoxStage
            ref={boxRef}
            className="relative h-[62vh] w-full max-w-4xl"
            config={{ box: s.box, finish: s.finish, ribbon: s.ribbon, filling: s.filling }}
            tied
            onReady={() => void letterIntoBox()}
          />
          <div className={`relative transition ${phase === "lista" ? "opacity-100" : "pointer-events-none opacity-0"}`}>
            <GoldButton onClick={next}>
              Seguir con el envío <span aria-hidden>→</span>
            </GoldButton>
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
            maxLength={600}
            disabled={hand.writing}
            placeholder="Escribí acá…"
            onChange={(e) => {
              sound.play("write")
              setL({ text: e.target.value })
            }}
          />
          <span className="self-end text-[11px] normal-case tracking-normal text-[rgba(245,230,210,0.45)]">{shown.length} / 600</span>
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

        <div className="flex flex-col gap-3 rounded-[24px] xp-glass p-4">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[rgba(245,230,210,0.6)]">Mensaje de voz</span>
          {rec.state === "recording" ? (
            <div className="flex items-center gap-4">
              <button type="button" onClick={rec.stop} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#e2553f] shadow-[0_0_0_6px_rgba(226,85,63,0.25)]" aria-label="Terminar la grabación">
                <span className="h-4 w-4 rounded-sm bg-white" />
              </button>
              <div className="flex h-10 flex-1 items-center gap-[3px]" aria-hidden>
                {rec.levels.map((v, i) => (
                  <span key={i} className="flex-1 rounded-full bg-[var(--brand-accent)]" style={{ height: `${Math.round(v * 100)}%` }} />
                ))}
              </div>
              <span className="w-12 text-right font-mono text-sm">0:{String(Math.floor(rec.seconds)).padStart(2, "0")}</span>
            </div>
          ) : L.audioUrl ? (
            <div className="flex flex-col gap-3">
              <audio src={L.audioUrl} controls className="w-full" />
              {rec.transcript && (
                <div className="rounded-2xl bg-[rgba(245,230,210,0.06)] p-3 text-sm italic text-[rgba(245,230,210,0.85)]">“{rec.transcript}”</div>
              )}
              <div className="flex flex-wrap gap-2">
                {rec.transcript && (
                  <GoldButton variant="ivory" className="!min-h-[40px] !px-4 !text-sm" onClick={() => aiImprove(rec.transcript)} disabled={!!thinking || hand.writing}>
                    Pasalo a la carta, Chispita
                  </GoldButton>
                )}
                <button
                  type="button"
                  onClick={() => {
                    rec.discard()
                    setL({ audioUrl: null, audioSeconds: 0 })
                  }}
                  className="text-sm font-semibold text-[rgba(245,230,210,0.7)] hover:text-[var(--brand-ivory)]"
                >
                  Borrar y grabar otro
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-4">
              <button type="button" onClick={rec.start} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--brand-accent)] text-[#3a0230] transition hover:scale-105" aria-label="Grabar un mensaje de voz">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
                  <rect x="9" y="3" width="6" height="11" rx="3" />
                  <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
                </svg>
              </button>
              <p className="text-sm text-[rgba(245,230,210,0.75)]">
                {rec.state === "denied" ? "No pudimos usar el micrófono. Revisá el permiso del navegador." : "Grabá hasta un minuto con tu voz. Se escucha al escanear el QR, y si querés Chispita lo pasa a la carta."}
              </p>
            </div>
          )}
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

        <GoldButton onClick={seal} disabled={(!L.text.trim() && !L.audioUrl) || hand.writing || sealing}>
          Sellar la carta y seguir <span aria-hidden>→</span>
        </GoldButton>
        {!L.text.trim() && !L.audioUrl && (
          <button type="button" onClick={next} className="-mt-2 text-sm font-semibold text-[rgba(245,230,210,0.6)] hover:text-[var(--brand-ivory)]">
            Seguir sin dedicatoria
          </button>
        )}
      </div>
    </div>
  )
}
