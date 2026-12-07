"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"

/**
 * Música propia de RegalarIA: se compone en el momento con el navegador (Web Audio), así que no
 * tiene derechos de autor de nadie y no pesa nada. Son acordes suaves y largos, con campanitas
 * que aparecen de a poco, como una música de fondo de tienda tranquila.
 *
 * También tiene los sonidos de la experiencia: la caja que se abre, la mano que deja un regalo,
 * el moño, la pluma que escribe.
 */

export type Sfx = "open" | "place" | "close" | "bow" | "sparkle" | "write" | "seal" | "tap" | "success"

type SoundApi = {
  enabled: boolean
  /** Ya se preguntó si quería sonido (para no volver a preguntar) */
  asked: boolean
  enable: () => void
  disable: () => void
  toggle: () => void
  markAsked: () => void
  play: (sfx: Sfx) => void
}

const SoundContext = createContext<SoundApi | null>(null)
const STORAGE_KEY = "regalaria-sonido"

// Acordes de la música: Cmaj9, Am9, Fmaj9, G6/9 (en Hz, voces medias)
const CHORDS: number[][] = [
  [130.81, 196.0, 246.94, 293.66, 329.63],
  [110.0, 164.81, 196.0, 246.94, 261.63],
  [87.31, 174.61, 220.0, 261.63, 329.63],
  [98.0, 146.83, 220.0, 246.94, 329.63],
]
// Notas de las campanitas para cada acorde (pentatónica que suena bien encima)
const BELLS: number[][] = [
  [523.25, 587.33, 659.25, 783.99, 987.77],
  [440.0, 523.25, 587.33, 659.25, 783.99],
  [523.25, 587.33, 698.46, 880.0, 1046.5],
  [493.88, 587.33, 659.25, 783.99, 880.0],
]
const CHORD_SECONDS = 8

class Engine {
  ctx: AudioContext
  master: GainNode
  music: GainNode
  fx: GainNode
  reverb: ConvolverNode
  private timer: ReturnType<typeof setInterval> | null = null
  private bellTimer: ReturnType<typeof setTimeout> | null = null
  private chord = 0
  playing = false

  constructor() {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    this.ctx = new Ctx()
    const comp = this.ctx.createDynamicsCompressor()
    comp.threshold.value = -18
    comp.ratio.value = 3
    comp.connect(this.ctx.destination)

    this.master = this.ctx.createGain()
    this.master.gain.value = 0.9
    this.master.connect(comp)

    this.reverb = this.ctx.createConvolver()
    this.reverb.buffer = this.impulse(3.2)
    const wet = this.ctx.createGain()
    wet.gain.value = 0.55
    this.reverb.connect(wet).connect(this.master)

    this.music = this.ctx.createGain()
    this.music.gain.value = 0
    this.music.connect(this.master)
    this.music.connect(this.reverb)

    this.fx = this.ctx.createGain()
    this.fx.gain.value = 0.55
    this.fx.connect(this.master)
    this.fx.connect(this.reverb)
  }

  /** Eco de sala grande, hecho con ruido que se apaga de a poco */
  private impulse(seconds: number) {
    const rate = this.ctx.sampleRate
    const len = Math.floor(rate * seconds)
    const buf = this.ctx.createBuffer(2, len, rate)
    for (let c = 0; c < 2; c++) {
      const data = buf.getChannelData(c)
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6)
      }
    }
    return buf
  }

  start() {
    if (this.ctx.state === "suspended") void this.ctx.resume()
    if (this.playing) return
    this.playing = true
    const now = this.ctx.currentTime
    this.music.gain.cancelScheduledValues(now)
    this.music.gain.setValueAtTime(this.music.gain.value, now)
    this.music.gain.linearRampToValueAtTime(0.22, now + 4)
    this.playChord()
    this.timer = setInterval(() => this.playChord(), CHORD_SECONDS * 1000)
    this.scheduleBell()
  }

  stop() {
    if (!this.playing) return
    this.playing = false
    const now = this.ctx.currentTime
    this.music.gain.cancelScheduledValues(now)
    this.music.gain.setValueAtTime(this.music.gain.value, now)
    this.music.gain.linearRampToValueAtTime(0, now + 1.5)
    if (this.timer) clearInterval(this.timer)
    if (this.bellTimer) clearTimeout(this.bellTimer)
    this.timer = null
    this.bellTimer = null
  }

  private playChord() {
    const notes = CHORDS[this.chord % CHORDS.length]
    const t = this.ctx.currentTime + 0.05
    const dur = CHORD_SECONDS + 3
    notes.forEach((f, i) => {
      for (const detune of [-6, 6]) {
        const osc = this.ctx.createOscillator()
        osc.type = i === 0 ? "sine" : "triangle"
        osc.frequency.value = f
        osc.detune.value = detune
        const filter = this.ctx.createBiquadFilter()
        filter.type = "lowpass"
        filter.frequency.value = 900
        filter.Q.value = 0.4
        const g = this.ctx.createGain()
        const peak = (i === 0 ? 0.11 : 0.06) / 2
        g.gain.setValueAtTime(0, t)
        g.gain.linearRampToValueAtTime(peak, t + 2.8)
        g.gain.setValueAtTime(peak, t + dur - 3.2)
        g.gain.linearRampToValueAtTime(0, t + dur)
        const pan = this.ctx.createStereoPanner()
        pan.pan.value = (i / (notes.length - 1)) * 0.8 - 0.4
        osc.connect(filter).connect(g).connect(pan).connect(this.music)
        osc.start(t)
        osc.stop(t + dur + 0.1)
      }
    })
    // Bajo muy suave, una octava abajo
    const sub = this.ctx.createOscillator()
    sub.type = "sine"
    sub.frequency.value = notes[0] / 2
    const sg = this.ctx.createGain()
    sg.gain.setValueAtTime(0, t)
    sg.gain.linearRampToValueAtTime(0.07, t + 3)
    sg.gain.linearRampToValueAtTime(0, t + dur)
    sub.connect(sg).connect(this.music)
    sub.start(t)
    sub.stop(t + dur + 0.1)
    this.chord++
  }

  private scheduleBell() {
    if (!this.playing) return
    const wait = 1400 + Math.random() * 2600
    this.bellTimer = setTimeout(() => {
      const set = BELLS[(this.chord + CHORDS.length - 1) % CHORDS.length]
      const f = set[Math.floor(Math.random() * set.length)]
      this.bell(f, 0.05 + Math.random() * 0.035, this.music, Math.random() * 1.2 - 0.6)
      // A veces una segunda campanita, como un eco
      if (Math.random() < 0.35) {
        setTimeout(() => this.bell(set[Math.floor(Math.random() * set.length)] * 2, 0.025, this.music, Math.random() - 0.5), 260)
      }
      this.scheduleBell()
    }, wait)
  }

  /** Campanita: seno con un poquito de FM y caída larga */
  bell(freq: number, vol: number, out: AudioNode, panValue = 0, decay = 2.4) {
    const t = this.ctx.currentTime + 0.01
    const car = this.ctx.createOscillator()
    car.type = "sine"
    car.frequency.value = freq
    const mod = this.ctx.createOscillator()
    mod.frequency.value = freq * 2.01
    const modGain = this.ctx.createGain()
    modGain.gain.setValueAtTime(freq * 0.6, t)
    modGain.gain.exponentialRampToValueAtTime(1, t + decay * 0.6)
    mod.connect(modGain).connect(car.frequency)
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(vol, t + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay)
    const pan = this.ctx.createStereoPanner()
    pan.pan.value = panValue
    car.connect(g).connect(pan).connect(out)
    car.start(t)
    mod.start(t)
    car.stop(t + decay + 0.05)
    mod.stop(t + decay + 0.05)
  }

  private noise(seconds: number) {
    const len = Math.floor(this.ctx.sampleRate * seconds)
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
    const src = this.ctx.createBufferSource()
    src.buffer = buf
    return src
  }

  /** Ruido filtrado que barre: el aire de la tapa que se abre */
  private whoosh(from: number, to: number, seconds: number, vol: number) {
    const t = this.ctx.currentTime
    const src = this.noise(seconds)
    const f = this.ctx.createBiquadFilter()
    f.type = "bandpass"
    f.Q.value = 1.2
    f.frequency.setValueAtTime(from, t)
    f.frequency.exponentialRampToValueAtTime(to, t + seconds)
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(vol, t + seconds * 0.3)
    g.gain.linearRampToValueAtTime(0, t + seconds)
    src.connect(f).connect(g).connect(this.fx)
    src.start(t)
  }

  /** Golpe suave y grave: algo que se apoya */
  private thump(freq: number, vol: number) {
    const t = this.ctx.currentTime
    const o = this.ctx.createOscillator()
    o.type = "sine"
    o.frequency.setValueAtTime(freq, t)
    o.frequency.exponentialRampToValueAtTime(freq * 0.45, t + 0.18)
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3)
    o.connect(g).connect(this.fx)
    o.start(t)
    o.stop(t + 0.32)
  }

  /** La pluma raspando el papel: un ruidito agudo y cortito */
  private scratch() {
    const t = this.ctx.currentTime
    const src = this.noise(0.06)
    const f = this.ctx.createBiquadFilter()
    f.type = "bandpass"
    f.frequency.value = 2800 + Math.random() * 1800
    f.Q.value = 2.5
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(0.07, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055)
    src.connect(f).connect(g).connect(this.fx)
    src.start(t)
  }

  play(sfx: Sfx) {
    if (this.ctx.state === "suspended") void this.ctx.resume()
    switch (sfx) {
      case "open":
        this.whoosh(300, 2400, 0.9, 0.25)
        this.bell(659.25, 0.05, this.fx, 0, 1.6)
        break
      case "close":
        this.whoosh(2000, 300, 0.7, 0.2)
        setTimeout(() => this.thump(140, 0.35), 620)
        break
      case "place":
        this.thump(220, 0.22)
        this.bell(1318.5, 0.02, this.fx, Math.random() - 0.5, 0.8)
        break
      case "bow":
        ;[783.99, 987.77, 1174.66, 1567.98].forEach((f, i) =>
          setTimeout(() => this.bell(f, 0.06, this.fx, i * 0.2 - 0.3, 2.2), i * 110)
        )
        break
      case "sparkle":
        for (let i = 0; i < 6; i++) {
          setTimeout(() => this.bell(1800 + Math.random() * 1800, 0.018, this.fx, Math.random() * 2 - 1, 0.9), i * 70)
        }
        break
      case "write":
        this.scratch()
        break
      case "seal":
        this.thump(110, 0.4)
        setTimeout(() => this.bell(523.25, 0.04, this.fx, 0, 1.8), 80)
        break
      case "tap":
        this.bell(1046.5, 0.025, this.fx, 0, 0.5)
        break
      case "success":
        ;[523.25, 659.25, 783.99, 1046.5].forEach((f, i) => setTimeout(() => this.bell(f, 0.06, this.fx, 0, 2.6), i * 140))
        break
    }
  }
}

export function SoundProvider({ children }: { children: React.ReactNode }) {
  const engine = useRef<Engine | null>(null)
  const [enabled, setEnabled] = useState(false)
  const [asked, setAsked] = useState(true)
  const lastWrite = useRef(0)
  const startRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY)
      setAsked(saved !== null)
      // Si ya eligió música, arranca sola con el primer toque (el navegador no deja antes)
      if (saved === "si") {
        const resume = (ev: Event) => {
          window.removeEventListener("pointerdown", resume, true)
          if ((ev.target as HTMLElement)?.closest?.("[data-sound-control]")) return
          startRef.current?.()
        }
        window.addEventListener("pointerdown", resume, true)
      }
    } catch {
      setAsked(false)
    }
  }, [])

  const getEngine = useCallback(() => {
    if (!engine.current) {
      try {
        engine.current = new Engine()
      } catch {
        return null
      }
    }
    return engine.current
  }, [])

  const save = (v: string) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, v)
    } catch {}
  }

  const enable = useCallback(() => {
    const e = getEngine()
    if (!e) return
    e.start()
    setEnabled(true)
    setAsked(true)
    save("si")
  }, [getEngine])

  startRef.current = enable

  const disable = useCallback(() => {
    engine.current?.stop()
    setEnabled(false)
    setAsked(true)
    save("no")
  }, [])

  const markAsked = useCallback(() => {
    setAsked(true)
    save("no")
  }, [])

  const play = useCallback(
    (sfx: Sfx) => {
      if (!enabled || !engine.current) return
      if (sfx === "write") {
        const now = performance.now()
        if (now - lastWrite.current < 45) return
        lastWrite.current = now
      }
      engine.current.play(sfx)
    },
    [enabled]
  )

  // Si la pestaña queda en segundo plano, la música baja; al volver, sigue
  useEffect(() => {
    const onVis = () => {
      const e = engine.current
      if (!e || !enabled) return
      if (document.hidden) e.stop()
      else e.start()
    }
    document.addEventListener("visibilitychange", onVis)
    return () => document.removeEventListener("visibilitychange", onVis)
  }, [enabled])

  const api = useMemo<SoundApi>(
    () => ({ enabled, asked, enable, disable, toggle: () => (enabled ? disable() : enable()), markAsked, play }),
    [enabled, asked, enable, disable, markAsked, play]
  )

  return (
    <SoundContext.Provider value={api}>
      {children}
      <SoundToggle />
    </SoundContext.Provider>
  )
}

export function useSound(): SoundApi {
  const ctx = useContext(SoundContext)
  if (ctx) return ctx
  return { enabled: false, asked: true, enable: () => {}, disable: () => {}, toggle: () => {}, markAsked: () => {}, play: () => {} }
}

/** Botón flotante para prender o apagar la música, abajo a la izquierda */
function SoundToggle() {
  const s = useContext(SoundContext)!
  if (!s.asked && !s.enabled) return null
  return (
    <button
      type="button"
      onClick={s.toggle}
      data-sound-control
      aria-pressed={s.enabled}
      aria-label={s.enabled ? "Apagar la música" : "Prender la música"}
      title={s.enabled ? "Apagar la música" : "Prender la música"}
      className="fixed bottom-4 left-4 z-40 flex h-11 items-center gap-2 rounded-full bg-[var(--brand-primary)] px-3.5 text-[var(--brand-ivory)] shadow-[0_10px_30px_-10px_rgba(43,10,36,0.6)] ring-1 ring-[rgba(254,194,3,0.35)] transition hover:scale-105"
    >
      <span className="flex h-4 items-end gap-[3px]" aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={`w-[3px] rounded-full bg-[var(--brand-accent)] ${s.enabled ? "xp-eq" : ""}`}
            style={{ height: s.enabled ? undefined : 4, animationDelay: `${i * 0.18}s` }}
          />
        ))}
      </span>
      <span className="hidden text-xs font-semibold xsmall:inline">{s.enabled ? "Música" : "Sin música"}</span>
    </button>
  )
}
