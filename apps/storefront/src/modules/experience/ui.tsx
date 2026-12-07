"use client"

import { useEffect, useState } from "react"

import Chispa from "@modules/guide/chispa"
import { usePhotos } from "./photos"
import { useSound } from "./sound"

/** Chispita hablando: el texto aparece de a poco, como si lo dijera en el momento */
export function ChispitaSays({
  children,
  text,
  tone = "dark",
  size = 64,
  className = "",
}: {
  text: string
  children?: React.ReactNode
  tone?: "dark" | "light"
  size?: number
  className?: string
}) {
  const [shown, setShown] = useState("")
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (reduce) {
      setShown(text)
      return
    }
    setShown("")
    let i = 0
    const id = setInterval(() => {
      i += 2
      setShown(text.slice(0, i))
      if (i >= text.length) clearInterval(id)
    }, 22)
    return () => clearInterval(id)
  }, [text])
  const dark = tone === "dark"
  return (
    <div className={`flex items-start gap-3 ${className}`}>
      <div className="xp-float shrink-0" style={{ ["--r" as string]: "-4deg" }}>
        <Chispa size={size} />
      </div>
      <div
        className={`relative rounded-[22px] rounded-tl-md px-4 py-3 text-[15px] leading-relaxed ${
          dark ? "xp-glass text-[var(--brand-ivory)]" : "bg-white text-[var(--brand-ink)] shadow-[0_14px_40px_-20px_rgba(43,10,36,0.45)] ring-1 ring-[var(--brand-line)]"
        }`}
        aria-live="polite"
      >
        <span className="sr-only">{text}</span>
        <span aria-hidden>{shown}</span>
        {children && <div className="mt-3">{children}</div>}
      </div>
    </div>
  )
}

export function GoldButton({
  children,
  onClick,
  disabled,
  variant = "gold",
  className = "",
  type = "button",
}: {
  children: React.ReactNode
  onClick?: () => void
  disabled?: boolean
  variant?: "gold" | "ghost" | "ivory"
  className?: string
  type?: "button" | "submit"
}) {
  const sound = useSound()
  const styles = {
    gold: "bg-[linear-gradient(135deg,#ffe27a,#fec203_45%,#e0a800)] text-[#3a0230] shadow-[0_14px_30px_-12px_rgba(254,194,3,0.65)] hover:brightness-105",
    ghost: "border border-[rgba(245,230,210,0.35)] text-[var(--brand-ivory)] hover:bg-[rgba(245,230,210,0.08)]",
    ivory: "bg-[var(--brand-ivory)] text-[var(--brand-primary)] hover:bg-white",
  }[variant]
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={() => {
        sound.play("tap")
        onClick?.()
      }}
      className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full px-6 text-[15px] font-bold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 ${styles} ${className}`}
    >
      {children}
    </button>
  )
}

export function Swatch({ color, active, label, onClick }: { color: string; active?: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      title={label}
      className={`group flex flex-col items-center gap-1.5 text-[11px] font-semibold ${active ? "text-[var(--brand-accent)]" : "text-[rgba(245,230,210,0.7)]"}`}
    >
      <span
        className={`h-9 w-9 rounded-full ring-2 ring-offset-2 ring-offset-[#2a0322] transition ${active ? "ring-[var(--brand-accent)] scale-110" : "ring-transparent group-hover:ring-[rgba(245,230,210,0.4)]"}`}
        style={{ background: `radial-gradient(circle at 35% 30%, rgba(255,255,255,0.45), transparent 45%), ${color}` }}
      />
      {label}
    </button>
  )
}

export const XP_STEPS = [
  { id: "elegir", name: "Elegí" },
  { id: "dedicatoria", name: "Dedicatoria" },
  { id: "caja", name: "La caja" },
  { id: "viaje", name: "El viaje" },
  { id: "pago", name: "Pago" },
  { id: "listo", name: "¡Listo!" },
] as const
export type XpStep = (typeof XP_STEPS)[number]["id"]

export function StepBar({ step, onGo, reached }: { step: XpStep; reached: number; onGo: (s: XpStep) => void }) {
  const idx = XP_STEPS.findIndex((s) => s.id === step)
  return (
    <nav aria-label="Pasos de tu regalo" className="w-full">
      <ol className="flex items-center gap-1.5 small:gap-3">
        {XP_STEPS.map((s, i) => {
          const done = i < idx
          const current = i === idx
          const can = i <= reached && s.id !== "listo"
          return (
            <li key={s.id} className="flex flex-1 items-center gap-1.5 small:gap-3">
              <button
                type="button"
                disabled={!can || current}
                onClick={() => onGo(s.id)}
                aria-current={current ? "step" : undefined}
                className="group flex min-w-0 items-center gap-2"
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition ${
                    current
                      ? "bg-[var(--brand-accent)] text-[#3a0230] shadow-[0_0_0_5px_rgba(254,194,3,0.18)]"
                      : done
                        ? "bg-[rgba(254,194,3,0.22)] text-[var(--brand-accent)]"
                        : "border border-[rgba(245,230,210,0.25)] text-[rgba(245,230,210,0.55)]"
                  }`}
                >
                  {done ? "✓" : i + 1}
                </span>
                <span className={`hidden truncate text-[13px] font-semibold medium:block ${current ? "text-[var(--brand-ivory)]" : "text-[rgba(245,230,210,0.55)]"}`}>{s.name}</span>
              </button>
              {i < XP_STEPS.length - 1 && <span className={`h-px flex-1 ${i < idx ? "bg-[var(--brand-accent)]" : "bg-[rgba(245,230,210,0.18)]"}`} />}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

export function GiftThumb({ handle, size = 56, className = "" }: { handle: string; size?: number; className?: string }) {
  const { src } = usePhotos()
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src(handle)} alt="" width={size} height={size} className={`shrink-0 rounded-2xl object-cover ${className}`} style={{ width: size, height: size }} />
  )
}

/** Fondo con brillitos dorados que suben despacio */
export function GoldDust({ count = 26 }: { count?: number }) {
  const [dots, setDots] = useState<{ l: number; s: number; d: number; t: number }[]>([])
  useEffect(() => {
    setDots(Array.from({ length: count }, () => ({ l: Math.random() * 100, s: 2 + Math.random() * 4, d: 9 + Math.random() * 12, t: -Math.random() * 20 })))
  }, [count])
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {dots.map((p, i) => (
        <span
          key={i}
          className="xp-dust absolute bottom-[-10px] rounded-full bg-[#ffe08a]"
          style={{ left: `${p.l}%`, width: p.s, height: p.s, animationDuration: `${p.d}s`, animationDelay: `${p.t}s`, boxShadow: "0 0 10px 2px rgba(254,194,3,0.55)" }}
        />
      ))}
    </div>
  )
}
