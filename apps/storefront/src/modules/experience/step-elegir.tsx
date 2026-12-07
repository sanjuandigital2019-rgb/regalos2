"use client"

import { useState } from "react"

import { Audience, AUDIENCES, BOXES, boxByCode, comboPrice, COMBOS, GIFTS, money, recommendBox } from "./catalog"
import ComboArt from "./combo-art"
import { useSound } from "./sound"
import { boxPrice, useXp } from "./state"
import { ChispitaSays, GiftThumb, GoldButton } from "./ui"

const MAX_SPACE = Math.max(...BOXES.map((b) => b.capacity))

export default function StepElegir() {
  const { s, set, go, chooseCombo, toggleItem, removeFromCart, next, totals, combo } = useXp()
  const sound = useSound()
  const initial: Audience = combo?.audience ?? (s.forMe ? "para-vos" : "mujer")
  const [aud, setAud] = useState<Audience>(initial)
  const [custom, setCustom] = useState(!combo && s.items.length > 0)
  const combos = COMBOS.filter((c) => c.audience === aud)
  const gifts = GIFTS.filter((g) => g.audience.includes(aud))
  const full = totals.space >= MAX_SPACE

  return (
    <div className="flex flex-col gap-8 pb-32">
      <ChispitaSays
        text={
          s.forMe
            ? "¡Qué lindo que te quieras regalar algo! Elegí un combo o armalo a tu gusto. Después escribimos la dedicatoria y armamos la caja juntos."
            : "¡Hola! Soy Chispita. Contame para quién es: te muestro combos listos para regalar, o lo armamos a tu gusto. Así no perdés tiempo."
        }
      />

      {s.cart.length > 0 && (
        <section className="xp-rise flex flex-col gap-3 rounded-[28px] border border-[rgba(254,194,3,0.35)] bg-[rgba(254,194,3,0.07)] p-5" aria-label="Tu carrito">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif-xp text-3xl italic">
              Tu carrito: {s.cart.length} caja{s.cart.length > 1 ? "s" : ""} · <span className="text-[var(--brand-accent)]">{money(totals.cart)}</span>
            </h2>
            <GoldButton onClick={() => go("viaje")}>
              Ir al envío y pagar <span aria-hidden>→</span>
            </GoldButton>
          </div>
          <ul className="grid gap-2 small:grid-cols-2">
            {s.cart.map((b, k) => (
              <li key={b.id} className="flex items-center gap-3 rounded-2xl bg-[rgba(245,230,210,0.07)] p-3">
                <div className="flex -space-x-3">
                  {b.items.slice(0, 3).map((h) => (
                    <GiftThumb key={h} handle={h} size={40} className="ring-2 ring-[#2a0322]" />
                  ))}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">
                    Caja {k + 1}: {b.name}
                  </div>
                  <div className="text-xs text-[rgba(245,230,210,0.65)]">
                    {b.letter.to ? `Para ${b.letter.to} · ` : ""}
                    {money(boxPrice(b))}
                  </div>
                </div>
                <button type="button" onClick={() => removeFromCart(b.id)} className="text-xs font-semibold text-[rgba(245,230,210,0.7)] hover:text-[#ffb4a6]">
                  Quitar
                </button>
              </li>
            ))}
          </ul>
          <p className="text-sm text-[rgba(245,230,210,0.7)]">Abajo podés armar otra caja.</p>
        </section>
      )}

      <div className="flex flex-col gap-4">
        <h2 className="font-serif-xp text-4xl italic small:text-5xl">¿Para quién es el regalo?</h2>
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="tablist" aria-label="Para quién es">
          {AUDIENCES.map((a) => (
            <button
              key={a.id}
              type="button"
              role="tab"
              aria-selected={aud === a.id}
              onClick={() => {
                sound.play("tap")
                setAud(a.id)
              }}
              className={`shrink-0 rounded-full px-5 py-2.5 text-sm font-semibold transition ${
                aud === a.id ? "bg-[var(--brand-ivory)] text-[var(--brand-primary)]" : "border border-[rgba(245,230,210,0.25)] text-[rgba(245,230,210,0.8)] hover:border-[rgba(245,230,210,0.5)]"
              }`}
            >
              {a.name}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-5 small:grid-cols-3">
        <button
          type="button"
          onClick={() => {
            sound.play("tap")
            setCustom(true)
            if (s.comboId) set({ comboId: null, items: [], arranged: false })
          }}
          aria-pressed={custom}
          className={`xp-rise flex min-h-[280px] flex-col items-center justify-center gap-4 rounded-[28px] border-2 border-dashed p-6 text-center transition ${
            custom ? "border-[var(--brand-accent)] bg-[rgba(254,194,3,0.07)]" : "border-[rgba(245,230,210,0.25)] hover:border-[rgba(245,230,210,0.5)]"
          }`}
          style={{ animationDelay: "0ms" }}
        >
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[rgba(254,194,3,0.15)] text-3xl text-[var(--brand-accent)]">+</span>
          <span className="font-serif-xp text-2xl font-semibold">Armalo a tu gusto</span>
          <span className="max-w-[22ch] text-sm text-[rgba(245,230,210,0.7)]">Elegí uno por uno los regalos que van en la caja.</span>
        </button>
        {combos.map((c, i) => {
          const active = s.comboId === c.id && !custom
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                sound.play("sparkle")
                setCustom(false)
                chooseCombo(c.id)
              }}
              aria-pressed={active}
              className={`xp-rise group flex flex-col overflow-hidden rounded-[28px] text-left transition ${
                active ? "ring-2 ring-[var(--brand-accent)] shadow-[0_30px_60px_-30px_rgba(254,194,3,0.6)]" : "ring-1 ring-[rgba(245,230,210,0.14)] hover:ring-[rgba(245,230,210,0.35)]"
              }`}
              style={{ animationDelay: `${(i + 1) * 90}ms` }}
            >
              <ComboArt combo={c} className="aspect-[4/3] w-full" />
              <div className="flex flex-1 flex-col gap-2 bg-[rgba(251,241,228,0.05)] p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-serif-xp text-2xl font-semibold">{c.name}</h3>
                  {c.badge && <span className="rounded-full bg-[rgba(254,194,3,0.16)] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-[var(--brand-accent)]">{c.badge}</span>}
                </div>
                <p className="text-sm text-[rgba(245,230,210,0.72)]">{c.description}</p>
                <div className="mt-auto flex items-end justify-between pt-3">
                  <div>
                    <div className="text-[11px] uppercase tracking-[0.14em] text-[rgba(245,230,210,0.5)]">Caja incluida</div>
                    <div className="text-2xl font-bold text-[var(--brand-accent)]">{money(comboPrice(c))}</div>
                  </div>
                  <span className={`rounded-full px-4 py-2 text-sm font-bold transition ${active ? "bg-[var(--brand-accent)] text-[#3a0230]" : "bg-[rgba(245,230,210,0.1)] group-hover:bg-[rgba(245,230,210,0.18)]"}`}>
                    {active ? "Elegido ✓" : "Elegir"}
                  </span>
                </div>
              </div>
            </button>
          )
        })}
      </div>

      {custom && (
        <section className="xp-fade flex flex-col gap-4" aria-label="Elegí los regalos">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h3 className="font-serif-xp text-3xl italic">Elegí lo que va adentro</h3>
            <div aria-live="polite" className="flex flex-col items-start gap-1.5">
              <div className="flex gap-1.5" aria-hidden>
                {Array.from({ length: MAX_SPACE }, (_, k) => (
                  <span key={k} className={`flex h-8 w-8 items-center justify-center rounded-lg text-sm font-bold transition ${k < totals.space ? "bg-[var(--brand-accent)] text-[#3a0230]" : "border border-dashed border-[rgba(245,230,210,0.35)] text-[rgba(245,230,210,0.4)]"}`}>
                    {k < totals.space ? "✓" : k + 1}
                  </span>
                ))}
              </div>
              <span className="text-sm font-semibold">
                {totals.space === 0
                  ? `Te entran hasta ${MAX_SPACE} lugares`
                  : totals.space >= MAX_SPACE
                    ? "Caja completa"
                    : `Usaste ${totals.space} · te quedan ${MAX_SPACE - totals.space} · entra en caja ${boxByCode(recommendBox(s.items)).name.toLowerCase()}`}
              </span>
            </div>
            <p className="w-full text-sm text-[rgba(245,230,210,0.7)]">
              Cada caja tiene lugares: {BOXES.map((b) => `${b.name.toLowerCase()} ${b.capacity}`).join(" · ")}. Casi todo ocupa 1 lugar; las cosas grandes ocupan 2.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 xsmall:grid-cols-3 small:grid-cols-5">
            {gifts.map((g) => {
              const on = s.items.includes(g.handle)
              const blocked = !on && totals.space + g.size > MAX_SPACE
              return (
                <button
                  key={g.handle}
                  type="button"
                  disabled={blocked}
                  onClick={() => {
                    sound.play(on ? "tap" : "place")
                    toggleItem(g.handle)
                  }}
                  aria-pressed={on}
                  className={`relative flex flex-col gap-2 rounded-3xl p-3 text-left transition disabled:opacity-35 ${on ? "bg-[rgba(254,194,3,0.12)] ring-2 ring-[var(--brand-accent)]" : "bg-[rgba(251,241,228,0.05)] ring-1 ring-[rgba(245,230,210,0.12)] hover:ring-[rgba(245,230,210,0.3)]"}`}
                >
                  <GiftThumb handle={g.handle} size={400} className="!h-auto !w-full aspect-square" />
                  <span className="text-sm font-semibold leading-tight">{g.title}</span>
                  <span className="text-sm text-[var(--brand-accent)]">{money(g.price)}</span>
                  <span className="text-[11px] text-[rgba(245,230,210,0.6)]">Ocupa {g.size === 1 ? "1 lugar" : "2 lugares"}</span>
                  {on && <span className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full bg-[var(--brand-accent)] text-sm font-bold text-[#3a0230]">✓</span>}
                </button>
              )
            })}
          </div>
          {full && <p className="text-sm text-[var(--brand-accent)]">La caja grande está completa. Si querés sumar más, guardala en el carrito y armá otra caja.</p>}
        </section>
      )}

      {/* Barra con lo elegido */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[rgba(245,230,210,0.12)] bg-[rgba(42,3,34,0.92)] backdrop-blur-md">
        <div className="content-container flex items-center justify-between gap-3 py-3 pl-14 small:pl-0">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex -space-x-3">
              {s.items.slice(0, 5).map((h) => (
                <GiftThumb key={h} handle={h} size={40} className="ring-2 ring-[#2a0322]" />
              ))}
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">{s.items.length ? (combo && !custom ? combo.name : `${s.items.length} regalo${s.items.length > 1 ? "s" : ""}`) : "Todavía no elegiste"}</div>
              {s.items.length > 0 && <div className="text-sm text-[var(--brand-accent)]">{money(totals.gifts + totals.box)}</div>}
            </div>
          </div>
          <GoldButton onClick={next} disabled={!s.items.length}>
            Escribir la dedicatoria <span aria-hidden>→</span>
          </GoldButton>
        </div>
      </div>
    </div>
  )
}
