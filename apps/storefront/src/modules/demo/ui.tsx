"use client"

/* eslint-disable @next/next/no-img-element -- imagenes de muestra livianas */
import Chispa from "@modules/guide/chispa"
import { BrandLogo } from "@modules/common/components/logo"

import { money, productByHandle, productImage } from "./data"

/** Marco de la pantalla de la tienda dentro de la demo: barra ciruela con el logo y el contenido. */
export function Screen({ children, title, wide }: { children: React.ReactNode; title?: string; wide?: boolean }) {
  return (
    <div className="overflow-hidden rounded-[28px] border border-ui-border-base bg-ui-bg-base shadow-[0_30px_60px_-30px_rgba(43,10,36,0.35)]">
      <div className="flex h-12 items-center justify-between bg-[var(--brand-primary)] px-4">
        <BrandLogo height={24} tone="marfil" />
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[rgba(245,230,210,0.6)]">Demo</span>
      </div>
      <div className={`p-4 small:p-6 ${wide ? "" : ""}`}>
        {title && <h3 className="font-display text-2xl mb-4">{title}</h3>}
        {children}
      </div>
    </div>
  )
}

/** Globo de Chispa: lo que dice la guía en ese momento. */
export function ChispaSays({ children, size = 48 }: { children: React.ReactNode; size?: number }) {
  return (
    <div className="flex items-start gap-3">
      <Chispa size={size} className="shrink-0 drop-shadow-[0_6px_10px_rgba(254,194,3,0.45)]" />
      <div className="relative rounded-2xl rounded-tl-sm bg-[var(--brand-primary)] px-4 py-3 text-sm leading-relaxed text-[var(--brand-ivory)]">
        {children}
      </div>
    </div>
  )
}

export function Btn({
  children,
  onClick,
  kind = "primary",
  disabled,
  className = "",
}: {
  children: React.ReactNode
  onClick?: () => void
  kind?: "primary" | "accent" | "ghost"
  disabled?: boolean
  className?: string
}) {
  const styles = {
    primary: "bg-[var(--brand-primary)] text-[var(--brand-paper)] hover:bg-[var(--brand-primary-deep)]",
    accent: "bg-[var(--brand-accent)] text-[var(--brand-primary)] hover:brightness-95 shadow-[0_10px_24px_-12px_rgba(254,194,3,0.9)]",
    ghost: "border border-[var(--brand-primary)] text-[var(--brand-primary)] hover:bg-[var(--brand-primary-soft)]",
  }
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition disabled:opacity-50 ${styles[kind]} ${className}`}
    >
      {children}
    </button>
  )
}

export function Chip({ active, children, onClick }: { active?: boolean; children: React.ReactNode; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3.5 py-1.5 text-sm transition ${
        active
          ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-[var(--brand-paper)]"
          : "border-ui-border-base bg-white text-ui-fg-base hover:border-[var(--brand-primary)]"
      }`}
    >
      {children}
    </button>
  )
}

export function ProductThumb({ handle, size = 56 }: { handle: string; size?: number }) {
  return (
    <img
      src={productImage(handle)}
      alt=""
      width={size}
      height={size}
      className="shrink-0 rounded-xl bg-[var(--brand-stone)] object-cover"
      style={{ width: size, height: size }}
    />
  )
}

export function Row({ label, value, strong }: { label: React.ReactNode; value: React.ReactNode; strong?: boolean }) {
  return (
    <div className={`flex items-center justify-between gap-4 py-1.5 ${strong ? "text-base font-semibold" : "text-sm"}`}>
      <span className={strong ? "" : "text-ui-fg-subtle"}>{label}</span>
      <span>{value}</span>
    </div>
  )
}

/** Barra de avance (capacidad de la caja, envío gratis). */
export function Progress({ value, tone = "accent" }: { value: number; tone?: "accent" | "primary" }) {
  return (
    <div className="h-3 w-full overflow-hidden rounded-full bg-[var(--brand-stone)]">
      <div
        className="h-full rounded-full transition-[width] duration-500"
        style={{
          width: `${Math.max(0, Math.min(100, value))}%`,
          background: tone === "accent" ? "linear-gradient(90deg,#fec203,#ffd84d)" : "var(--brand-primary)",
        }}
      />
    </div>
  )
}

export function ItemLine({ handle }: { handle: string }) {
  const p = productByHandle(handle)
  if (!p) return null
  return (
    <div className="flex items-center gap-3 py-1.5">
      <ProductThumb handle={handle} size={40} />
      <span className="flex-1 text-sm">{p.title}</span>
      <span className="text-sm">{money(p.price)}</span>
    </div>
  )
}

/** QR de muestra: dibujo fijo a partir de un texto (no se escanea). */
export function FakeQr({ text, size = 140 }: { text: string; size?: number }) {
  const n = 21
  let seed = 0
  for (const c of text) seed = (seed * 31 + c.charCodeAt(0)) >>> 0
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 2 ** 32
  }
  const finder = (x: number, y: number) => {
    const inBox = (ox: number, oy: number) => x >= ox && x < ox + 7 && y >= oy && y < oy + 7
    for (const [ox, oy] of [
      [0, 0],
      [n - 7, 0],
      [0, n - 7],
    ]) {
      if (inBox(ox, oy)) {
        const dx = x - ox
        const dy = y - oy
        return dx === 0 || dy === 0 || dx === 6 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4) ? 1 : 0
      }
    }
    return -1
  }
  const cells: React.ReactNode[] = []
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const f = finder(x, y)
      const on = f === -1 ? rnd() > 0.52 : f === 1
      if (on) cells.push(<rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />)
    }
  return (
    <svg viewBox={`-1 -1 ${n + 2} ${n + 2}`} width={size} height={size} className="rounded-lg bg-white" aria-label="Código QR de ejemplo">
      <g fill="#2b0a24">{cells}</g>
    </svg>
  )
}

/** Dibujo de la caja RegalarIA vista de frente, con el moño y el relleno elegidos. */
export function GiftBoxArt({ ribbon = "#4e023f", filling = "#c8a46e", open, children }: { ribbon?: string; filling?: string; open?: boolean; children?: React.ReactNode }) {
  return (
    <div className="relative mx-auto w-full max-w-[340px]">
      <svg viewBox="0 0 320 220" className="w-full">
        <defs>
          <pattern id="rombos" width="22" height="22" patternUnits="userSpaceOnUse">
            <rect width="22" height="22" fill="#f6dccb" />
            <path d="M11 6 L15 11 L11 16 L7 11 Z" fill="#4e023f" opacity="0.85" />
          </pattern>
        </defs>
        {open ? (
          <>
            <path d="M40 70 L280 70 L262 44 L58 44 Z" fill="#4e023f" />
            <rect x="40" y="70" width="240" height="20" fill={filling} />
          </>
        ) : (
          <rect x="34" y="56" width="252" height="34" rx="6" fill="url(#rombos)" stroke="#e9c8b4" />
        )}
        <rect x="40" y="88" width="240" height="122" rx="8" fill="url(#rombos)" stroke="#e9c8b4" />
        <rect x="88" y="126" width="144" height="48" rx="10" fill="#f6dccb" />
        <text x="160" y="158" textAnchor="middle" fontFamily="Outfit, sans-serif" fontWeight="700" fontSize="24" fill="#4e023f">
          regalar<tspan fill="#4e023f">IA</tspan>
        </text>
        {!open && (
          <g fill="none" stroke={ribbon} strokeWidth="7" strokeLinecap="round">
            <path d="M160 56 C140 26 112 30 120 46 C126 58 150 58 160 56 Z" fill={ribbon} />
            <path d="M160 56 C180 26 208 30 200 46 C194 58 170 58 160 56 Z" fill={ribbon} />
          </g>
        )}
      </svg>
      {children}
    </div>
  )
}
