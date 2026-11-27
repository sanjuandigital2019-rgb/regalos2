import { audienceById, Combo } from "./catalog"

const POSES = [
  { left: "6%", top: "18%", rot: -9, size: "46%", z: 1 },
  { left: "44%", top: "8%", rot: 7, size: "44%", z: 2 },
  { left: "26%", top: "44%", rot: -2, size: "48%", z: 3 },
]

/** Composición de los productos del combo, como fotos apoyadas sobre una mesa con luz cálida */
export default function ComboArt({ combo, className = "", float = true }: { combo: Combo; className?: string; float?: boolean }) {
  const a = audienceById(combo.audience)
  const items = combo.items.slice(0, 3)
  return (
    <div
      className={`xp-banner-art relative overflow-hidden ${className}`}
      style={{ background: `radial-gradient(120% 90% at 30% 10%, ${a.from}, ${a.to})` }}
      aria-hidden
    >
      <div className="absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_100%,rgba(0,0,0,0.22),transparent)]" />
      <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[rgba(255,255,255,0.18)] blur-2xl" />
      {items.map((h, i) => {
        const p = POSES[i]
        return (
          <div
            key={h}
            className={float ? "xp-float absolute" : "absolute"}
            style={{ left: p.left, top: p.top, width: p.size, zIndex: p.z, ["--r" as string]: `${p.rot}deg`, animationDelay: `${i * -1.3}s`, transform: `rotate(${p.rot}deg)` }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/productos/${h}.svg`} alt="" className="aspect-square w-full rounded-[22%] ring-4 ring-[rgba(255,255,255,0.65)]" />
          </div>
        )
      })}
      {/* Moñito en la esquina */}
      <svg viewBox="0 0 64 40" className="absolute bottom-3 right-3 w-14 drop-shadow" style={{ zIndex: 4 }}>
        <path d="M32 20C22 4 6 6 10 18c2 6 14 6 22 2zM32 20c10-16 26-14 22-2-2 6-14 6-22 2z" fill={a.accent} />
        <path d="M30 22l-8 16M34 22l8 16" stroke={a.accent} strokeWidth="5" strokeLinecap="round" />
        <circle cx="32" cy="20" r="5" fill={a.accent === "#fec203" ? "#4e023f" : "#fec203"} />
      </svg>
    </div>
  )
}
