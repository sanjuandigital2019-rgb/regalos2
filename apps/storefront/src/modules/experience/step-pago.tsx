"use client"

import { useState } from "react"

import { DELIVERY_SLOTS } from "@modules/demo/data"
import { boxByCode, finishById, giftByHandle, money } from "./catalog"
import { letterFont } from "./letter"
import { OrderRecord, useOrders, useProfile } from "./local"
import { useSound } from "./sound"
import { boxPrice, useXp } from "./state"
import { ChispitaSays, GiftThumb, GoldButton } from "./ui"

const field =
  "w-full rounded-2xl border border-[rgba(245,230,210,0.18)] bg-[rgba(245,230,210,0.06)] px-4 py-3 text-[15px] text-[var(--brand-ivory)] placeholder:text-[rgba(245,230,210,0.4)] outline-none focus:border-[var(--brand-accent)]"

function GoogleG() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}

export default function StepPago() {
  const { s, set, next, go, totals, removeFromCart } = useXp()
  const sound = useSound()
  const [profile, setProfile] = useProfile()
  const [, setOrders] = useOrders()
  const [login, setLogin] = useState(false)
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [consent, setConsent] = useState(false)
  const [pay, setPay] = useState<"idle" | "sheet" | "processing" | "approved">("idle")
  const [method, setMethod] = useState<"cuenta" | "tarjeta">("cuenta")
  const slot = DELIVERY_SLOTS.find((x) => x.id === s.slot)

  function signIn(e: React.FormEvent) {
    e.preventDefault()
    const n = name.trim() || "Invitado"
    setProfile({ name: n, email: email.trim() || "invitado@ejemplo.com", avatar: n.charAt(0).toUpperCase(), consent })
    sound.play("success")
    setLogin(false)
  }

  async function payNow() {
    setPay("processing")
    await new Promise((r) => setTimeout(r, 2000))
    const code = `RG-${Math.random().toString(36).slice(2, 8).toUpperCase()}`
    const order: OrderRecord = {
      code,
      createdAt: new Date().toISOString(),
      customer: profile?.name ?? "Invitado",
      email: profile?.email ?? "",
      comboName: s.cart.length > 1 ? `${s.cart.length} cajas` : (s.cart[0]?.name ?? "Armada a tu gusto"),
      audience: s.forMe ? "Para vos" : "A gusto",
      items: s.cart.flatMap((b) => b.items),
      box: s.cart.map((b) => b.box).join("+"),
      total: totals.total,
      shipping: totals.shipping,
      mode: "envio",
      destination: s.dest?.label ?? "",
      slot: slot?.name ?? "",
      day: s.day,
      hasAudio: s.cart.some((b) => !!b.letter.audioUrl),
      hasLetter: s.cart.some((b) => !!b.letter.text.trim()),
      status: "pagado",
    }
    setOrders((prev) => [order, ...prev].slice(0, 200))
    setPay("approved")
    sound.play("success")
    await new Promise((r) => setTimeout(r, 1400))
    set({ orderCode: code, paid: s.cart, cart: [] })
    next()
  }

  return (
    <div className="grid gap-6 pb-10 small:grid-cols-[minmax(0,1fr)_420px] small:items-start">
      {/* Resumen del carrito */}
      <section className="flex flex-col gap-5 rounded-[32px] xp-glass p-6 small:p-8" aria-label="Tu carrito">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-serif-xp text-4xl italic">{s.cart.length > 1 ? "Tus regalos" : "Tu regalo"}</h2>
          <button type="button" onClick={() => go("elegir")} className="text-sm font-semibold text-[var(--brand-accent)] hover:underline">
            + Armar otra caja
          </button>
        </div>
        {s.cart.map((b, k) => (
          <article key={b.id} className="rounded-3xl bg-[rgba(245,230,210,0.05)] p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-semibold">
                Caja {k + 1}: {b.name}
              </h3>
              <span className="flex items-center gap-3">
                <span className="font-bold text-[var(--brand-accent)]">{money(boxPrice(b))}</span>
                {s.cart.length > 1 && pay === "idle" && (
                  <button type="button" onClick={() => removeFromCart(b.id)} className="text-xs text-[rgba(245,230,210,0.6)] hover:text-[#ffb4a6]">
                    Quitar
                  </button>
                )}
              </span>
            </div>
            <ul className="mt-2 flex flex-col divide-y divide-[rgba(245,230,210,0.1)]">
              {b.items.map((h) => {
                const g = giftByHandle(h)
                return (
                  <li key={h} className="flex items-center gap-3 py-2">
                    <GiftThumb handle={h} size={40} />
                    <span className="flex-1 text-sm">{g?.title}</span>
                    <span className="text-sm text-[rgba(245,230,210,0.8)]">{money(g?.price ?? 0)}</span>
                  </li>
                )
              })}
              <li className="flex items-center gap-3 py-2">
                <span className="h-10 w-10 shrink-0 rounded-2xl ring-1 ring-[rgba(245,230,210,0.3)]" style={{ background: finishById(b.finish).color }} />
                <span className="flex-1 text-sm">
                  Caja {boxByCode(b.box).name.toLowerCase()} {finishById(b.finish).name.toLowerCase()}
                </span>
                <span className="text-sm text-[rgba(245,230,210,0.8)]">Incluida</span>
              </li>
            </ul>
            {(b.letter.text || b.letter.audioUrl) && (
              <div className="xp-paper mt-2 rounded-md px-4 py-3">
                <div className={`${letterFont(b.letter.font).className} line-clamp-2 text-lg`}>{b.letter.text || "Mensaje de voz"}</div>
                <div className="mt-1 font-fell text-xs italic opacity-70">Dedicatoria con QR{b.letter.audioUrl ? " y mensaje de voz" : ""}</div>
              </div>
            )}
          </article>
        ))}
        <div className="grid gap-1 rounded-2xl bg-[rgba(245,230,210,0.05)] p-4 text-sm">
          <div className="flex justify-between">
            <span className="text-[rgba(245,230,210,0.7)]">Entrega</span>
            <span>
              {s.day === "hoy" ? "Hoy" : "Mañana"} · {slot?.name} ({slot?.hours})
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[rgba(245,230,210,0.7)]">Destino</span>
            <span>{s.dest?.label}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[rgba(245,230,210,0.7)]">Envío (Todo Envío)</span>
            <span>{money(totals.shipping)}</span>
          </div>
        </div>
        <div className="flex items-end justify-between border-t border-[rgba(245,230,210,0.12)] pt-4">
          <span className="text-lg">Total</span>
          <span className="text-4xl font-bold text-[var(--brand-accent)]">{money(totals.total)}</span>
        </div>
      </section>

      <aside className="flex flex-col gap-5">
        {!profile ? (
          <>
            <ChispitaSays text="Último paso: entrá con tu cuenta de Google. Así guardamos tu regalo y, si querés, tus fechas importantes para avisarte antes." />
            {!login ? (
              <button
                type="button"
                onClick={() => setLogin(true)}
                className="flex min-h-[54px] items-center justify-center gap-3 rounded-full bg-white px-6 text-[15px] font-semibold text-[#1f1f1f] shadow-[0_10px_30px_-12px_rgba(0,0,0,0.5)] transition hover:bg-[#f7f7f7]"
              >
                <GoogleG /> Continuar con Google
              </button>
            ) : (
              <form onSubmit={signIn} className="xp-pop flex flex-col gap-3 rounded-[28px] xp-glass p-5">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <GoogleG /> Ingreso con Google (simulado en la demo)
                </div>
                <p className="text-xs text-[rgba(245,230,210,0.6)]">En la tienda real se abre la ventana de Google. Acá escribí un nombre para ver cómo queda.</p>
                <input className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="Tu nombre" autoFocus />
                <input className={field} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@correo.com" />
                <label className="flex items-start gap-3 text-sm text-[rgba(245,230,210,0.85)]">
                  <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 h-4 w-4 accent-[#fec203]" />
                  Quiero que RegalarIA guarde mis fechas importantes y me avise unos días antes.
                </label>
                <GoldButton type="submit">Entrar</GoldButton>
              </form>
            )}
          </>
        ) : (
          <>
            <div className="flex items-center gap-3 rounded-[24px] xp-glass p-4">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--brand-accent)] text-lg font-bold text-[#3a0230]">{profile.avatar}</span>
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{profile.name}</div>
                <div className="truncate text-xs text-[rgba(245,230,210,0.6)]">{profile.email}</div>
              </div>
              <span className="text-xs text-[var(--brand-accent)]">✓ Con Google</span>
            </div>
            <ChispitaSays text={`¡Gracias, ${profile.name.split(" ")[0]}! Ahora pagás con Mercado Pago y yo me ocupo del resto.`} />
            {pay === "idle" && (
              <button
                type="button"
                onClick={() => {
                  sound.play("tap")
                  setPay("sheet")
                }}
                className="flex min-h-[56px] items-center justify-center gap-3 rounded-full bg-[#009ee3] px-6 text-[16px] font-bold text-white shadow-[0_14px_30px_-12px_rgba(0,158,227,0.7)] transition hover:brightness-105"
              >
                Pagar con Mercado Pago
              </button>
            )}
            {pay !== "idle" && (
              <div className="xp-pop overflow-hidden rounded-[28px] bg-white text-[#1f1f1f] shadow-[0_30px_60px_-30px_rgba(0,0,0,0.7)]">
                <div className="flex items-center justify-between bg-[#009ee3] px-5 py-3 text-white">
                  <span className="font-bold">Mercado Pago</span>
                  <span className="text-xs opacity-90">Demo · no se cobra</span>
                </div>
                <div className="flex flex-col gap-4 p-5">
                  {pay === "approved" ? (
                    <div className="flex flex-col items-center gap-2 py-6 text-center">
                      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#00a650] text-2xl text-white">✓</span>
                      <div className="text-lg font-bold">¡Pago aprobado!</div>
                      <div className="text-sm text-[#666]">{money(totals.total)}</div>
                    </div>
                  ) : (
                    <>
                      <div className="text-sm text-[#666]">Pagás</div>
                      <div className="-mt-3 text-3xl font-bold">{money(totals.total)}</div>
                      <div className="flex flex-col gap-2">
                        {(
                          [
                            ["cuenta", "Dinero en cuenta", "Disponible"],
                            ["tarjeta", "Tarjeta de crédito o débito", "Hasta 3 cuotas sin interés (ejemplo)"],
                          ] as const
                        ).map(([id, t, d]) => (
                          <label key={id} className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-3 ${method === id ? "border-[#009ee3] bg-[#f0f9fe]" : "border-[#e5e5e5]"}`}>
                            <input type="radio" name="mp" checked={method === id} onChange={() => setMethod(id)} className="accent-[#009ee3]" />
                            <span className="flex-1">
                              <span className="block text-sm font-semibold">{t}</span>
                              <span className="text-xs text-[#666]">{d}</span>
                            </span>
                          </label>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={payNow}
                        disabled={pay === "processing" || !s.cart.length}
                        className="flex min-h-[50px] items-center justify-center gap-2 rounded-xl bg-[#009ee3] font-bold text-white disabled:opacity-70"
                      >
                        {pay === "processing" ? (
                          <>
                            <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Procesando…
                          </>
                        ) : (
                          `Pagar ${money(totals.total)}`
                        )}
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
            <button type="button" onClick={() => setProfile(null)} className="text-xs text-[rgba(245,230,210,0.5)] hover:text-[var(--brand-ivory)]">
              No soy {profile.name.split(" ")[0]}: usar otra cuenta
            </button>
          </>
        )}
      </aside>
    </div>
  )
}
