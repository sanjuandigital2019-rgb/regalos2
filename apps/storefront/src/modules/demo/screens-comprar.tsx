"use client"

import { useEffect, useMemo, useState } from "react"

import DemoMap, { MapMarker } from "./demo-map"
import {
  boxBySize,
  DELIVERY_SLOTS,
  FILLINGS,
  LatLng,
  money,
  nearestPoint,
  pointById,
  productByHandle,
  RIBBONS,
  SAMPLE_ADDRESSES,
  STOCK_POINTS,
  StockPointId,
  TODO_ENVIO_RATE,
  fetchRoute,
} from "./data"
import { useDemo } from "./state"
import { Btn, Chip, GiftBoxArt, ItemLine, Row, Screen } from "./ui"

/* ---------------------------------- Personalizar ---------------------------------- */

const AI_NEW = [
  "Feliz cumple. Que este año te traiga calma, risas y muchos momentos para vos. Te quiero mucho.",
  "Gracias por estar siempre. Este regalo es una excusa para recordarte lo importante que sos.",
]

export function PersonalizeScreen() {
  const { s, set } = useDemo()
  const [thinking, setThinking] = useState(false)
  const ribbon = RIBBONS.find((r) => r.id === s.ribbon) ?? RIBBONS[0]
  const filling = FILLINGS.find((f) => f.id === s.filling) ?? FILLINGS[0]

  const ai = (mode: "mejorar" | "nueva") => {
    setThinking(true)
    setTimeout(() => {
      setThinking(false)
      if (mode === "mejorar" && s.dedication.trim()) {
        const t = s.dedication.trim()
        const fixed = t.charAt(0).toUpperCase() + t.slice(1).replace(/\s+/g, " ")
        set({ dedication: `${/[.!?]$/.test(fixed) ? fixed : `${fixed}.`} Que lo disfrutes mucho, con todo mi cariño.` })
      } else {
        set({ dedication: AI_NEW[s.dedication.length % AI_NEW.length] })
      }
    }, 900)
  }

  return (
    <Screen title="Personalizá tu caja">
      <div className="grid gap-5 small:grid-cols-[1fr_1fr]">
        <div className="flex flex-col gap-4">
          <div>
            <div className="mb-2 text-sm font-semibold">Cinta</div>
            <div className="flex flex-wrap gap-2">
              {RIBBONS.map((r) => (
                <Chip key={r.id} active={s.ribbon === r.id} onClick={() => set({ ribbon: r.id })}>
                  <span className="mr-1.5 inline-block h-3 w-3 rounded-full align-middle" style={{ background: r.color }} />
                  {r.name}
                </Chip>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-2 text-sm font-semibold">Relleno</div>
            <div className="flex flex-wrap gap-2">
              {FILLINGS.map((f) => (
                <Chip key={f.id} active={s.filling === f.id} onClick={() => set({ filling: f.id })}>
                  <span className="mr-1.5 inline-block h-3 w-3 rounded-full align-middle" style={{ background: f.color }} />
                  {f.name}
                </Chip>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-2 text-sm font-semibold">Dedicatoria</div>
            <textarea
              value={s.dedication}
              onChange={(e) => set({ dedication: e.target.value.slice(0, 200) })}
              rows={4}
              placeholder="Escribí tu mensaje, o pedile ayuda a la IA"
              className="w-full rounded-xl border border-ui-border-base bg-white p-3 text-sm"
            />
            <div className="mt-2 flex flex-wrap gap-2">
              {s.dedication.trim() && (
                <Btn kind="accent" onClick={() => ai("mejorar")} disabled={thinking} className="!px-4 !py-1.5 text-xs">
                  ✦ Mejorá lo que escribí
                </Btn>
              )}
              <Btn kind={s.dedication.trim() ? "ghost" : "accent"} onClick={() => ai("nueva")} disabled={thinking} className="!px-4 !py-1.5 text-xs">
                ✦ Escribime una
              </Btn>
              {thinking && <span className="self-center text-xs text-ui-fg-subtle">Escribiendo…</span>}
            </div>
            <p className="mt-1 text-[11px] text-ui-fg-muted">Siempre la revisás vos antes de pagar.</p>
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <span className="text-xs font-semibold uppercase tracking-wide text-ui-fg-muted">Vista previa</span>
          <GiftBoxArt ribbon={ribbon.color} filling={filling.color} />
          <div className="rounded-2xl border border-[#e9c8b4] bg-[#fffaf3] p-4 shadow-sm">
            <div className="mb-1 text-[11px] uppercase tracking-[0.14em] text-ui-fg-muted">Tarjeta con QR</div>
            <p className="font-display text-lg leading-snug text-[var(--brand-primary)]">
              {s.dedication.trim() || "Tu mensaje va a aparecer acá."}
            </p>
          </div>
        </div>
      </div>
    </Screen>
  )
}

/* ---------------------------------- Ingresar ---------------------------------- */

export function LoginScreen() {
  const { s, set, next } = useDemo()
  return (
    <Screen title="Ingresá para terminar tu compra">
      <div className="mx-auto flex max-w-sm flex-col items-center gap-4 py-4 text-center">
        <p className="text-sm text-ui-fg-subtle">
          Mirar y armar es libre. Para pagar, ingresás con tu cuenta: así seguís el pedido y te avisamos cuando llega.
        </p>
        {s.loggedIn ? (
          <div className="w-full rounded-2xl bg-[var(--brand-primary-soft)] p-4 text-sm">
            ✓ Ingresaste con la <b>cuenta de ejemplo</b>. Tu carrito se conservó.
            <div className="mt-3">
              <Btn kind="accent" onClick={next}>
                Seguir
              </Btn>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => set({ loggedIn: true })}
            className="flex w-full items-center justify-center gap-3 rounded-full border border-ui-border-base bg-white px-5 py-3 text-sm font-semibold shadow-sm hover:bg-[var(--brand-stone)]"
          >
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
              <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
              <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
              <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
              <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
            </svg>
            Continuar con Google
          </button>
        )}
        <p className="text-[11px] text-ui-fg-muted">En la demo no se usa ninguna cuenta real.</p>
      </div>
    </Screen>
  )
}

/* ---------------------------------- Entrega a domicilio (Todo Envío) ---------------------------------- */

export function DeliveryScreen() {
  const { s, set, totals } = useDemo()
  const [loading, setLoading] = useState(false)

  const chooseDest = async (pos: LatLng, label: string) => {
    const point = nearestPoint(pos)
    set({ dest: { pos, label }, point: point.id })
    setLoading(true)
    const route = await fetchRoute(point.pos, pos)
    setLoading(false)
    set({ route })
  }

  useEffect(() => {
    if (!s.dest) chooseDest(SAMPLE_ADDRESSES[0].pos, SAMPLE_ADDRESSES[0].detail)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const point = pointById(s.point)
  const markers = useMemo<MapMarker[]>(
    () => [
      ...STOCK_POINTS.map((p) => ({ id: p.id, pos: p.pos, kind: "point" as const, label: p.name, active: p.id === s.point })),
      ...(s.dest ? [{ id: "dest", pos: s.dest.pos, kind: "home" as const, label: "Entrega" }] : []),
    ],
    [s.point, s.dest]
  )
  const km = s.route ? Math.round(s.route.km * 10) / 10 : 0
  const night = s.slot === "noche"

  return (
    <Screen title="¿Dónde y cuándo lo entregamos?">
      <div className="grid gap-5 small:grid-cols-[1.3fr_1fr]">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            {SAMPLE_ADDRESSES.map((a) => (
              <Chip key={a.label} active={s.dest?.label === a.detail} onClick={() => chooseDest(a.pos, a.detail)}>
                {a.label}
              </Chip>
            ))}
          </div>
          <DemoMap
            markers={markers}
            path={s.route?.path}
            onMapClick={(pos) => chooseDest(pos, "Punto marcado en el mapa")}
            fitKey={`${s.dest?.pos.lat}-${s.route?.km}`}
            height={300}
          />
          <p className="text-[11px] text-ui-fg-muted">Tocá el mapa para marcar otra dirección. Las direcciones y los puntos son de ejemplo.</p>
        </div>
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2">
            <input
              value={s.recipient.name}
              onChange={(e) => set({ recipient: { ...s.recipient, name: e.target.value } })}
              className="rounded-xl border border-ui-border-base bg-white px-3 py-2 text-sm"
              aria-label="Nombre de quien recibe"
            />
            <input
              value={s.recipient.phone}
              onChange={(e) => set({ recipient: { ...s.recipient, phone: e.target.value } })}
              className="rounded-xl border border-ui-border-base bg-white px-3 py-2 text-sm"
              aria-label="Teléfono de quien recibe"
            />
          </div>
          <div>
            <div className="mb-1.5 text-sm font-semibold">Día</div>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["hoy", "Hoy"],
                  ["manana", "Mañana"],
                  ["programar", "Otra fecha"],
                ] as const
              ).map(([id, label]) => (
                <Chip key={id} active={s.day === id} onClick={() => set({ day: id })}>
                  {label}
                </Chip>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-1.5 text-sm font-semibold">Franja</div>
            <div className="flex flex-wrap gap-2">
              {DELIVERY_SLOTS.map((sl) => (
                <Chip key={sl.id} active={s.slot === sl.id} onClick={() => set({ slot: sl.id })}>
                  {sl.name} · {sl.hours}
                </Chip>
              ))}
            </div>
          </div>
          <div className="rounded-2xl bg-[var(--brand-stone)] p-4">
            <div className="mb-1 flex items-center gap-2 text-sm font-semibold">
              <span className="rounded-md bg-[var(--brand-primary)] px-2 py-0.5 text-[11px] text-[var(--brand-accent)]">Todo Envío</span>
              Costo del envío
            </div>
            {loading || !s.route ? (
              <p className="text-sm text-ui-fg-subtle">Calculando el recorrido…</p>
            ) : (
              <>
                <Row label="Sale desde" value={point.name} />
                <Row label="Recorrido" value={`${km.toLocaleString("es-AR")} km · ~${s.route.minutes} min`} />
                <Row
                  label="Tarifa"
                  value={km <= 3 ? "Tramo fijo hasta 3 km" : `${km.toLocaleString("es-AR")} km × ${money(night ? TODO_ENVIO_RATE.night : TODO_ENVIO_RATE.day)}`}
                />
                <Row label="Envío" value={money(totals.shippingNormal)} />
                {totals.freeShipping && <Row label="Envío gratis por tu compra" value={`− ${money(totals.shippingNormal)}`} />}
                <div className="mt-1 border-t border-ui-border-base pt-1">
                  <Row label="Pagás de envío" value={totals.shipping ? money(totals.shipping) : "Gratis"} strong />
                </div>
                {!s.route.real && <p className="mt-1 text-[11px] text-ui-fg-muted">Distancia estimada: el servicio de rutas no respondió.</p>}
              </>
            )}
          </div>
        </div>
      </div>
    </Screen>
  )
}

/* ---------------------------------- Retiro en un punto ---------------------------------- */

export function PickupChoiceScreen() {
  const { s, set } = useDemo()
  const hasAll = (id: StockPointId) => s.items.every((h) => (productByHandle(h)?.stock[id] ?? 0) > 0)
  const missing = (id: StockPointId) => s.items.filter((h) => (productByHandle(h)?.stock[id] ?? 0) === 0).map((h) => productByHandle(h)?.title)

  useEffect(() => {
    if (!hasAll(s.point)) {
      const ok = STOCK_POINTS.find((p) => hasAll(p.id))
      if (ok) set({ point: ok.id })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const markers = useMemo<MapMarker[]>(
    () => STOCK_POINTS.map((p) => ({ id: p.id, pos: p.pos, kind: "pick" as const, label: p.name, active: p.id === s.point })),
    [s.point]
  )

  return (
    <Screen title="¿Dónde lo pasás a buscar?">
      <div className="grid gap-5 small:grid-cols-[1.3fr_1fr]">
        <DemoMap
          markers={markers}
          onMarkerClick={(id) => hasAll(id as StockPointId) && set({ point: id as StockPointId })}
          fitKey="puntos"
          height={320}
        />
        <div className="flex flex-col gap-2">
          {STOCK_POINTS.map((p) => {
            const ok = hasAll(p.id)
            return (
              <button
                key={p.id}
                type="button"
                disabled={!ok}
                onClick={() => set({ point: p.id })}
                className={`rounded-2xl border p-3 text-left text-sm transition disabled:opacity-60 ${
                  s.point === p.id ? "border-[var(--brand-primary)] bg-[var(--brand-primary-soft)]" : "border-ui-border-base bg-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <b>{p.name}</b>
                  <span className={`text-xs ${ok ? "text-[var(--brand-primary)]" : "text-ui-fg-muted"}`}>{ok ? "Tiene todo" : "Falta stock"}</span>
                </div>
                <div className="text-xs text-ui-fg-subtle">{p.address} · {p.hours}</div>
                {!ok && <div className="mt-1 text-[11px] text-ui-fg-muted">No tiene: {missing(p.id).join(", ")}</div>}
              </button>
            )
          })}
          <div className="mt-1">
            <div className="mb-1.5 text-sm font-semibold">¿Cuándo pasás?</div>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["hoy", "Hoy desde las 18 h"],
                  ["manana", "Mañana"],
                ] as const
              ).map(([id, label]) => (
                <Chip key={id} active={s.day === id} onClick={() => set({ day: id })}>
                  {label}
                </Chip>
              ))}
            </div>
          </div>
          <div className="mt-2 rounded-xl bg-[var(--brand-stone)] px-4 py-3 text-sm">
            Envío: <b>sin costo</b>. Te avisamos cuando esté lista para retirar.
          </div>
        </div>
      </div>
    </Screen>
  )
}

/* ---------------------------------- Revisar y pagar ---------------------------------- */

export function PayScreen() {
  const { s, set, totals, next } = useDemo()
  const [step, setStep] = useState<"review" | "mp" | "processing" | "ok">(s.paid ? "ok" : "review")
  const point = pointById(s.point)

  const pay = () => {
    setStep("processing")
    setTimeout(() => {
      setStep("ok")
      set({ paid: true })
    }, 1600)
  }

  return (
    <Screen title="Revisá y pagá">
      <div className="grid gap-5 small:grid-cols-[1.2fr_1fr]">
        <div className="flex flex-col gap-3 rounded-2xl border border-ui-border-base bg-white p-4">
          <div className="text-sm font-semibold">Caja {boxBySize(s.box).name.toLowerCase()}</div>
          {s.items.map((h) => (
            <ItemLine key={h} handle={h} />
          ))}
          {s.extras.map((h) => (
            <ItemLine key={h} handle={h} />
          ))}
          <div className="rounded-xl bg-[#fffaf3] p-3 text-sm italic text-[var(--brand-primary)]">
            “{s.dedication.trim() || "Sin dedicatoria"}”
          </div>
          <div className="text-sm text-ui-fg-subtle">
            {s.mode === "envio" ? (
              <>
                Para <b>{s.recipient.name}</b> · {s.dest?.label} · {s.day === "hoy" ? "hoy" : s.day === "manana" ? "mañana" : "fecha programada"},{" "}
                {DELIVERY_SLOTS.find((x) => x.id === s.slot)?.hours} · por Todo Envío
              </>
            ) : (
              <>
                Retirás en <b>{point.name}</b> ({point.address}) · {s.day === "hoy" ? "hoy" : "mañana"}
              </>
            )}
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <div className="rounded-2xl bg-[var(--brand-stone)] p-4">
            <Row label="Productos y caja" value={money(totals.subtotal)} />
            <Row label="Envío" value={s.mode === "retiro" ? "Sin costo" : totals.shipping ? money(totals.shipping) : "Gratis"} />
            <div className="mt-1 border-t border-ui-border-base pt-1">
              <Row label="Total" value={money(totals.total)} strong />
            </div>
          </div>
          {step === "review" && (
            <Btn kind="primary" onClick={() => setStep("mp")} className="w-full !py-3">
              Pagar con Mercado Pago
            </Btn>
          )}
          {step === "mp" && (
            <div className="rounded-2xl border-2 border-[#00a6e0] bg-white p-4 text-sm">
              <div className="mb-2 font-semibold text-[#0a5a8a]">Mercado Pago · simulado</div>
              <p className="text-ui-fg-subtle">Se elegiría tarjeta, dinero en cuenta o cuotas. En la demo no se cobra nada.</p>
              <button type="button" onClick={pay} className="mt-3 w-full rounded-lg bg-[#009ee3] py-2.5 font-semibold text-white">
                Pagar {money(totals.total)}
              </button>
            </div>
          )}
          {step === "processing" && <div className="rounded-2xl bg-white p-4 text-center text-sm">Confirmando el pago…</div>}
          {step === "ok" && (
            <div className="rounded-2xl bg-[var(--brand-primary)] p-4 text-sm text-[var(--brand-ivory)]">
              <div className="text-base font-semibold text-[var(--brand-accent)]">✓ Pago aprobado</div>
              Pedido <b>{s.codes.order}</b> creado. Te mandamos la confirmación por mail.
              <div className="mt-3">
                <Btn kind="accent" onClick={next}>
                  Ver qué pasa ahora
                </Btn>
              </div>
            </div>
          )}
          <p className="text-[11px] text-ui-fg-muted">Recién con el pago aprobado se crea el pedido y se reserva el stock.</p>
        </div>
      </div>
    </Screen>
  )
}
