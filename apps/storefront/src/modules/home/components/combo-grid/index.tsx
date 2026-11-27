"use client"

import { useState } from "react"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Audience, AUDIENCES, boxByCode, comboPrice, COMBOS, giftByHandle, money } from "@modules/experience/catalog"
import ComboArt from "@modules/experience/combo-art"
import { useSound } from "@modules/experience/sound"

/** Todos los combos, por público, con el precio a la vista y un acceso a armar el propio */
export default function ComboGrid() {
  const [aud, setAud] = useState<Audience | "todos">("todos")
  const sound = useSound()
  const list = aud === "todos" ? COMBOS.filter((c) => c.badge) : COMBOS.filter((c) => c.audience === aud)

  return (
    <section id="combos" className="bg-[var(--brand-paper)] py-16 small:py-24" aria-labelledby="combos-title">
      <div className="content-container flex flex-col gap-10">
        <div className="flex flex-col items-start justify-between gap-6 small:flex-row small:items-end">
          <div className="flex max-w-xl flex-col gap-3">
            <span className="brand-eyebrow">Regalos listos en un toque</span>
            <h2 id="combos-title" className="font-serif-xp text-5xl font-semibold leading-[1.02] text-[var(--brand-ink)] small:text-6xl">
              Combos pensados <em className="text-[var(--brand-primary)]">para cada persona</em>
            </h2>
            <p className="text-lg text-[var(--brand-muted)]">Elegí uno y mirá cómo se arma tu caja en 3D. O armalo a tu gusto: la caja la recomienda Chispita.</p>
          </div>
          <div className="no-scrollbar -mx-4 flex max-w-full gap-2 overflow-x-auto px-4" role="tablist" aria-label="Filtrar por persona">
            {[{ id: "todos" as const, name: "Destacados" }, ...AUDIENCES].map((a) => (
              <button
                key={a.id}
                type="button"
                role="tab"
                aria-selected={aud === a.id}
                onClick={() => {
                  sound.play("tap")
                  setAud(a.id)
                }}
                className={`shrink-0 rounded-full px-5 py-2.5 text-sm font-semibold transition ${aud === a.id ? "bg-[var(--brand-primary)] text-[var(--brand-ivory)]" : "bg-white text-[var(--brand-ink)] ring-1 ring-[var(--brand-line)] hover:ring-[var(--brand-primary)]"}`}
              >
                {a.name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-6 xsmall:grid-cols-2 small:grid-cols-3">
          {list.map((c, k) => (
            <LocalizedClientLink
              key={c.id}
              href={`/experiencia?combo=${c.id}`}
              onClick={() => sound.play("sparkle")}
              className="xp-rise group flex flex-col overflow-hidden rounded-[30px] bg-white shadow-[0_30px_60px_-40px_rgba(43,10,36,0.5)] ring-1 ring-[var(--brand-line)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_40px_70px_-35px_rgba(43,10,36,0.55)]"
              style={{ animationDelay: `${k * 70}ms` }}
            >
              <ComboArt combo={c} className="aspect-[5/4] w-full" />
              <div className="flex flex-1 flex-col gap-2 p-6">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--brand-muted)]">{AUDIENCES.find((a) => a.id === c.audience)?.name}</span>
                  {c.badge && <span className="rounded-full bg-[#fff1bf] px-2.5 py-1 text-[11px] font-bold text-[var(--brand-primary)]">{c.badge}</span>}
                </div>
                <h3 className="font-serif-xp text-3xl font-semibold text-[var(--brand-ink)]">{c.name}</h3>
                <p className="text-sm text-[var(--brand-muted)]">{c.items.map((h) => giftByHandle(h)?.short).join(" · ")}</p>
                <div className="mt-auto flex items-end justify-between pt-4">
                  <div>
                    <div className="text-[11px] uppercase tracking-[0.14em] text-[var(--brand-muted)]">Con caja {boxByCode(c.box).name.toLowerCase()} y moño</div>
                    <div className="text-2xl font-bold text-[var(--brand-primary)]">{money(comboPrice(c))}</div>
                  </div>
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--brand-primary)] text-[var(--brand-accent)] transition group-hover:scale-110" aria-hidden>
                    →
                  </span>
                </div>
              </div>
            </LocalizedClientLink>
          ))}
          <LocalizedClientLink
            href="/experiencia"
            className="brand-plum xp-rise group relative flex min-h-[360px] flex-col justify-between overflow-hidden rounded-[30px] p-7"
            style={{ animationDelay: `${list.length * 70}ms` }}
          >
            <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[rgba(254,194,3,0.22)] blur-2xl" />
            <span className="relative text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--brand-accent)]">A tu manera</span>
            <div className="relative flex flex-col gap-3">
              <h3 className="font-serif-xp text-4xl font-semibold leading-tight text-[var(--brand-ivory)]">Armá tu propio combo</h3>
              <p className="text-[rgba(245,230,210,0.8)]">Elegí los regalos uno por uno. Chispita te recomienda la caja y la ordena con vos.</p>
              <span className="mt-2 inline-flex w-fit items-center gap-2 rounded-full bg-[var(--brand-accent)] px-5 py-3 text-sm font-bold text-[var(--brand-primary)] transition group-hover:scale-105">
                Empezar <span aria-hidden>→</span>
              </span>
            </div>
          </LocalizedClientLink>
        </div>
      </div>
    </section>
  )
}
