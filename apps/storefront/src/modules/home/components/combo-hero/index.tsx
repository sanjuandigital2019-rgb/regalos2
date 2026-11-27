"use client"

import { useCallback, useEffect, useRef, useState } from "react"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { AUDIENCES, comboPrice, COMBOS, money } from "@modules/experience/catalog"
import { useSound } from "@modules/experience/sound"

const SLIDES = AUDIENCES.map((a) => {
  const combo = COMBOS.find((c) => c.audience === a.id && c.badge) ?? COMBOS.find((c) => c.audience === a.id)!
  return { a, combo }
})

const DELAY = 6500

/** Una caja de regalo dibujada, con tapa y moño, que hace de centro de cada banner */
function BoxArt({ ribbon, body, lid }: { ribbon: string; body: string; lid: string }) {
  return (
    <svg viewBox="0 0 320 300" className="w-full drop-shadow-[0_40px_40px_rgba(0,0,0,0.35)]" aria-hidden>
      <defs>
        <linearGradient id="bx-body" x1="0" x2="1">
          <stop offset="0" stopColor={body} />
          <stop offset="1" stopColor={body} stopOpacity="0.82" />
        </linearGradient>
        <linearGradient id="bx-shine" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <ellipse cx="160" cy="282" rx="130" ry="12" fill="#000" opacity="0.18" />
      <rect x="44" y="120" width="232" height="160" rx="10" fill="url(#bx-body)" />
      <rect x="44" y="120" width="232" height="160" rx="10" fill="url(#bx-shine)" />
      <rect x="146" y="120" width="28" height="160" fill={ribbon} />
      <rect x="30" y="92" width="260" height="44" rx="8" fill={lid} />
      <rect x="30" y="92" width="260" height="44" rx="8" fill="url(#bx-shine)" />
      <rect x="146" y="92" width="28" height="44" fill={ribbon} />
      <path d="M160 92c-26-44-74-40-62-10 7 17 40 16 62 10zM160 92c26-44 74-40 62-10-7 17-40 16-62 10z" fill={ribbon} />
      <path d="M152 96l-22 40M168 96l22 40" stroke={ribbon} strokeWidth="12" strokeLinecap="round" />
      <circle cx="160" cy="92" r="13" fill={ribbon} />
      <circle cx="160" cy="92" r="13" fill="url(#bx-shine)" />
    </svg>
  )
}

/** Banners grandes de combos por público, que pasan solos */
export default function ComboHero() {
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const touch = useRef<number | null>(null)
  const sound = useSound()
  const n = SLIDES.length
  const go = useCallback((k: number) => setI(((k % n) + n) % n), [n])

  useEffect(() => {
    if (paused) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const id = setTimeout(() => go(i + 1), DELAY)
    return () => clearTimeout(id)
  }, [i, paused, go])

  return (
    <section
      className="relative overflow-hidden"
      aria-roledescription="carrusel"
      aria-label="Combos de regalo"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touch.current === null) return
        const dx = e.changedTouches[0].clientX - touch.current
        if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1))
        touch.current = null
      }}
    >
      <div className="relative h-[640px] xsmall:h-[600px] small:h-[620px]">
        {SLIDES.map(({ a, combo }, k) => {
          const on = k === i
          const light = a.id === "ninos" || a.id === "para-vos"
          return (
            <div
              key={a.id}
              aria-hidden={!on}
              role="group"
              aria-roledescription="banner"
              aria-label={`${k + 1} de ${n}: ${a.name}`}
              className={`absolute inset-0 transition-opacity duration-1000 ${on ? "opacity-100" : "pointer-events-none opacity-0"}`}
              style={{ background: `radial-gradient(120% 120% at 85% 20%, ${a.to}, ${a.from} 60%)`, color: a.ink }}
            >
              {/* Textura de grano y halo de luz */}
              <div className="absolute inset-0 opacity-[0.18] mix-blend-overlay [background-image:radial-gradient(rgba(255,255,255,0.8)_1px,transparent_1px)] [background-size:4px_4px]" />
              <div className="absolute -left-32 -top-32 h-[520px] w-[520px] rounded-full bg-[rgba(255,255,255,0.12)] blur-3xl" />
              <div className="content-container relative grid h-full items-center gap-6 py-10 small:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
                <div className={`flex flex-col gap-5 ${on ? "xp-rise" : ""}`}>
                  <span className="inline-flex w-fit items-center gap-2 rounded-full px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.2em]" style={{ background: light ? "rgba(78,2,63,0.1)" : "rgba(245,230,210,0.12)" }}>
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: a.accent }} />
                    Combos · {a.name}
                  </span>
                  <h2 className="font-serif-xp max-w-[13ch] text-[44px] font-semibold leading-[0.98] xsmall:text-6xl small:text-7xl">{a.title}</h2>
                  <p className="max-w-md text-lg leading-relaxed opacity-85">{a.tagline}</p>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-3 pt-1">
                    <LocalizedClientLink
                      href={`/experiencia?combo=${combo.id}`}
                      tabIndex={on ? 0 : -1}
                      onClick={() => sound.play("sparkle")}
                      className="inline-flex min-h-[52px] items-center gap-2 rounded-full px-7 text-[15px] font-bold shadow-[0_16px_34px_-14px_rgba(0,0,0,0.5)] transition hover:scale-[1.02]"
                      style={{ background: a.accent, color: a.accent === "#fec203" ? "#3a0230" : "#fbf1e4" }}
                    >
                      Quiero «{combo.name}» <span aria-hidden>→</span>
                    </LocalizedClientLink>
                    <div className="leading-tight">
                      <div className="text-[11px] uppercase tracking-[0.16em] opacity-70">Caja armada desde</div>
                      <div className="text-2xl font-bold">{money(comboPrice(combo))}</div>
                    </div>
                  </div>
                  <LocalizedClientLink href={`/experiencia${a.id === "para-vos" ? "?para=mi" : ""}`} tabIndex={on ? 0 : -1} className="w-fit text-sm font-semibold underline-offset-4 opacity-80 hover:underline">
                    O armá tu propio combo
                  </LocalizedClientLink>
                </div>
                <div className="relative mx-auto hidden w-full max-w-[460px] xsmall:block">
                  <div className="absolute inset-[12%] rounded-full blur-2xl" style={{ background: light ? "rgba(255,255,255,0.55)" : "rgba(254,194,3,0.25)" }} />
                  <div className={`relative ${on ? "xp-pop" : ""}`}>
                    <BoxArt ribbon={a.id === "hombre" || a.id === "adultos" || a.id === "mujer" ? "#e4b43a" : "#4e023f"} body={light ? "#4e023f" : "#f5e6d2"} lid={light ? "#6a0d56" : "#fbf1e4"} />
                  </div>
                  {combo.items.slice(0, 3).map((h, j) => (
                    <div
                      key={h}
                      className="xp-float absolute w-[34%]"
                      style={{
                        left: ["-6%", "70%", "58%"][j],
                        top: ["2%", "-4%", "58%"][j],
                        ["--r" as string]: `${[-10, 8, 4][j]}deg`,
                        animationDelay: `${j * -1.7}s`,
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/productos/${h}.svg`} alt="" className="aspect-square w-full rounded-[24%] shadow-[0_24px_40px_-16px_rgba(0,0,0,0.45)] ring-4 ring-[rgba(255,255,255,0.7)]" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Controles */}
      <div className="absolute inset-x-0 bottom-6 z-10">
        <div className="content-container flex items-center justify-between">
          <div className="flex gap-2" role="tablist" aria-label="Elegí un banner">
            {SLIDES.map(({ a }, k) => (
              <button
                key={a.id}
                type="button"
                role="tab"
                aria-selected={k === i}
                aria-label={a.name}
                onClick={() => go(k)}
                className="group relative h-2 overflow-hidden rounded-full bg-[rgba(255,255,255,0.35)] transition-all"
                style={{ width: k === i ? 44 : 14 }}
              >
                {k === i && !paused && <span key={i} className="absolute inset-y-0 left-0 bg-[rgba(255,255,255,0.95)] [animation:xp-progress_6.5s_linear_forwards]" />}
                {k === i && paused && <span className="absolute inset-0 bg-[rgba(255,255,255,0.95)]" />}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            {[-1, 1].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => go(i + d)}
                aria-label={d < 0 ? "Banner anterior" : "Banner siguiente"}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-[rgba(255,255,255,0.18)] text-lg backdrop-blur transition hover:bg-[rgba(255,255,255,0.3)]"
                style={{ color: SLIDES[i].a.ink }}
              >
                {d < 0 ? "←" : "→"}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
