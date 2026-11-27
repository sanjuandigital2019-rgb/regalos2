"use client"

import { useCallback, useEffect, useRef, useState } from "react"

import type { LetterFont } from "./state"

export const LETTER_FONTS: { id: LetterFont; name: string; className: string; size: string }[] = [
  { id: "pinyon", name: "Clásica", className: "font-script-pinyon", size: "text-[30px] leading-[1.35] small:text-[34px]" },
  { id: "apple", name: "Manuscrita", className: "font-script-apple", size: "text-[17px] leading-[1.9] small:text-[19px]" },
  { id: "fell", name: "Antigua", className: "font-fell italic", size: "text-[21px] leading-[1.55] small:text-[23px]" },
]
export const letterFont = (id: LetterFont) => LETTER_FONTS.find((f) => f.id === id) ?? LETTER_FONTS[0]

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]

/** Cada letra nueva aparece como tinta fresca; las que ya estaban no se vuelven a animar */
function Inked({ text, caret }: { text: string; caret?: boolean }) {
  const lines = text.split("\n")
  let n = 0
  return (
    <>
      {lines.map((line, li) => (
        <span key={li}>
          {line.split(/(\s+)/).map((tok, ti) => {
            if (/^\s+$/.test(tok)) {
              n += tok.length
              return <span key={ti}>{tok}</span>
            }
            const start = n
            n += tok.length
            return (
              <span key={ti} className="inline-block whitespace-nowrap">
                {Array.from(tok).map((ch, ci) => (
                  <span key={`${start + ci}-${ch}`} className="xp-ink">
                    {ch}
                  </span>
                ))}
              </span>
            )
          })}
          {li < lines.length - 1 && <br />}
        </span>
      ))}
      {caret && <span className="xp-caret" aria-hidden />}
    </>
  )
}

export function WaxSeal({ size = 84, className = "" }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} aria-hidden>
      <defs>
        <radialGradient id="wax" cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor="#a3227f" />
          <stop offset="0.55" stopColor="#6a0d56" />
          <stop offset="1" stopColor="#3a0230" />
        </radialGradient>
      </defs>
      <path
        d="M50 4c8 0 11 6 18 8s14-1 18 6-1 12 2 19 9 10 7 18-9 9-11 16 3 14-4 19-12 0-19 4-9 10-17 10-10-7-17-10-14 1-19-4-1-12-4-19-9-9-11-16 5-11 7-18-6-12-2-19 11-4 18-6 10-8 18-8z"
        fill="url(#wax)"
      />
      <circle cx="50" cy="50" r="29" fill="none" stroke="rgba(254,194,3,0.55)" strokeWidth="2.5" />
      <circle cx="50" cy="50" r="24" fill="none" stroke="rgba(0,0,0,0.25)" strokeWidth="1.5" />
      <text x="50" y="62" textAnchor="middle" fontFamily="'Pinyon Script', cursive" fontSize="36" fill="#fec203" opacity="0.95">
        R
      </text>
      <ellipse cx="36" cy="28" rx="10" ry="5" fill="rgba(255,255,255,0.18)" transform="rotate(-30 36 28)" />
    </svg>
  )
}

/** La carta en papel antiguo: fecha, saludo, el mensaje a mano, la firma y el sello de lacre */
export function LetterPaper({
  to,
  from,
  text,
  font,
  caret,
  audioSeconds,
  qr,
  sealed = true,
  placeholder = "Escribí tu mensaje acá abajo y miralo aparecer a mano…",
  className = "",
}: {
  to: string
  from: string
  text: string
  font: LetterFont
  caret?: boolean
  audioSeconds?: number
  qr?: string | null
  sealed?: boolean
  placeholder?: string
  className?: string
}) {
  const f = letterFont(font)
  const [date, setDate] = useState("")
  useEffect(() => {
    const d = new Date()
    setDate(`San Juan, ${d.getDate()} de ${MONTHS[d.getMonth()]} de ${d.getFullYear()}`)
  }, [])
  return (
    <div className={`xp-paper relative overflow-hidden rounded-[6px] px-7 pb-10 pt-8 small:px-12 small:pb-14 small:pt-11 ${className}`}>
      {/* Bordes quemados por el tiempo */}
      <div aria-hidden className="pointer-events-none absolute inset-0 rounded-[6px] shadow-[inset_0_0_0_1px_rgba(120,70,30,0.18),inset_0_0_40px_rgba(120,70,30,0.2)]" />
      <div className="relative flex items-start justify-between gap-4">
        <div className="font-fell text-[11px] uppercase tracking-[0.3em] text-[rgba(58,28,16,0.55)]">RegalarIA</div>
        <div className="font-fell text-sm italic text-[rgba(58,28,16,0.65)]">{date}</div>
      </div>
      <div className={`relative mt-6 ${f.className} ${f.size}`}>
        <p className="mb-3">{to.trim() ? `Para ${to.trim()},` : "Para vos,"}</p>
        <p className="min-h-[6em] break-words">
          {text ? <Inked text={text} caret={caret} /> : <span className="opacity-35">{placeholder}</span>}
        </p>
        <p className="mt-6 text-right">{from.trim() ? `Con cariño, ${from.trim()}` : "Con cariño"}</p>
      </div>
      <div className="relative mt-8 flex items-end justify-between gap-4">
        <div className="flex items-center gap-3">
          {qr && (
            <div className="rounded-md bg-[rgba(255,255,255,0.35)] p-1.5 ring-1 ring-[rgba(58,28,16,0.15)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} alt="QR para abrir el mensaje" width={68} height={68} />
            </div>
          )}
          {!!audioSeconds && (
            <div className="flex items-center gap-2 rounded-full bg-[rgba(78,2,63,0.08)] px-3 py-1.5 font-fell text-sm italic text-[#4e023f]">
              <span aria-hidden>♪</span> Mensaje de voz · 0:{String(Math.round(audioSeconds)).padStart(2, "0")}
            </div>
          )}
        </div>
        {sealed && <WaxSeal size={78} className="-mb-3 -mr-2 rotate-[-8deg] drop-shadow-[0_6px_8px_rgba(0,0,0,0.35)]" />}
      </div>
    </div>
  )
}

/** Escribe un texto letra por letra, como si alguien lo hiciera a mano */
export function useHandwriting(onChar?: () => void) {
  const [value, setValue] = useState<string | null>(null)
  const [writing, setWriting] = useState(false)
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)
  const cb = useRef(onChar)
  cb.current = onChar
  const stop = useCallback(() => {
    if (timer.current) clearInterval(timer.current)
    timer.current = null
    setWriting(false)
  }, [])
  const write = useCallback(
    (full: string, done?: (t: string) => void) => {
      stop()
      setWriting(true)
      let i = 0
      setValue("")
      timer.current = setInterval(() => {
        i += full[i] === " " ? 2 : 1
        setValue(full.slice(0, i))
        if (i % 2 === 0) cb.current?.()
        if (i >= full.length) {
          stop()
          setValue(null)
          done?.(full)
        }
      }, 34)
    },
    [stop]
  )
  useEffect(() => stop, [stop])
  return { value, writing, write, stop }
}

/** Grabación del mensaje de voz, con las barritas del volumen y la transcripción si el navegador la tiene */
export function useRecorder(maxSeconds = 60) {
  const [state, setState] = useState<"idle" | "recording" | "done" | "denied">("idle")
  const [levels, setLevels] = useState<number[]>(Array(28).fill(0.08))
  const [seconds, setSeconds] = useState(0)
  const [url, setUrl] = useState<string | null>(null)
  const [transcript, setTranscript] = useState("")
  const rec = useRef<MediaRecorder | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const raf = useRef(0)
  const started = useRef(0)
  const speech = useRef<{ stop: () => void } | null>(null)

  const cleanup = useCallback(() => {
    cancelAnimationFrame(raf.current)
    stream.current?.getTracks().forEach((t) => t.stop())
    stream.current = null
    speech.current?.stop()
    speech.current = null
  }, [])

  const stop = useCallback(() => {
    if (rec.current && rec.current.state !== "inactive") rec.current.stop()
  }, [])

  const start = useCallback(async () => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true })
      stream.current = s
      const chunks: Blob[] = []
      const r = new MediaRecorder(s)
      rec.current = r
      r.ondataavailable = (e) => e.data.size && chunks.push(e.data)
      r.onstop = () => {
        const blob = new Blob(chunks, { type: r.mimeType || "audio/webm" })
        setUrl((old) => {
          if (old) URL.revokeObjectURL(old)
          return URL.createObjectURL(blob)
        })
        setSeconds((performance.now() - started.current) / 1000)
        setState("done")
        cleanup()
      }
      // Volumen en vivo para dibujar las barritas
      const ctx = new AudioContext()
      const src = ctx.createMediaStreamSource(s)
      const an = ctx.createAnalyser()
      an.fftSize = 64
      src.connect(an)
      const data = new Uint8Array(an.frequencyBinCount)
      const tick = () => {
        an.getByteFrequencyData(data)
        setLevels(Array.from({ length: 28 }, (_, i) => Math.max(0.08, (data[i % data.length] ?? 0) / 255)))
        const el = (performance.now() - started.current) / 1000
        setSeconds(el)
        if (el >= maxSeconds) stop()
        else raf.current = requestAnimationFrame(tick)
      }
      // Transcripción con el reconocimiento de voz del navegador (Chrome, Edge, Safari)
      const W = window as unknown as { SpeechRecognition?: new () => SpeechLike; webkitSpeechRecognition?: new () => SpeechLike }
      const SR = W.SpeechRecognition || W.webkitSpeechRecognition
      setTranscript("")
      if (SR) {
        const sr = new SR()
        sr.lang = "es-AR"
        sr.continuous = true
        sr.interimResults = true
        sr.onresult = (e: SpeechEvent) => {
          let t = ""
          for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript + " "
          setTranscript(t.trim())
        }
        try {
          sr.start()
          speech.current = sr
        } catch {}
      }
      started.current = performance.now()
      r.start()
      setState("recording")
      tick()
    } catch {
      setState("denied")
    }
  }, [cleanup, maxSeconds, stop])

  const discard = useCallback(() => {
    setUrl((old) => {
      if (old) URL.revokeObjectURL(old)
      return null
    })
    setSeconds(0)
    setTranscript("")
    setState("idle")
  }, [])

  useEffect(() => cleanup, [cleanup])
  return { state, levels, seconds, url, transcript, start, stop, discard }
}

type SpeechLike = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: (e: SpeechEvent) => void
  start: () => void
  stop: () => void
}
type SpeechEvent = { results: { length: number; [i: number]: { 0: { transcript: string } } } }
