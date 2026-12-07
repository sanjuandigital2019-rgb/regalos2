"use client"

import dynamic from "next/dynamic"
import { useEffect, useMemo, useRef, useState } from "react"

import { pointAlong } from "@modules/demo/demo-map"
import { DELIVERY_SLOTS, fetchRoute, LatLng, nearestPoint, SAMPLE_ADDRESSES, TODO_ENVIO_RATE } from "@modules/demo/data"
import { money } from "./catalog"
import { useSound } from "./sound"
import { useXp } from "./state"
import { ChispitaSays, GoldButton } from "./ui"

const DemoMap = dynamic(() => import("@modules/demo/demo-map"), { ssr: false })

/** El regalo sale de un punto de partida (sin nombre de tienda) y viaja por el mapa hasta la puerta */
export default function StepViaje() {
  const { s, set, next, totals } = useXp()
  const sound = useSound()
  const [loading, setLoading] = useState(false)
  const [progress, setProgress] = useState(0)
  const raf = useRef(0)
  const to = s.cart.length === 1 ? s.cart[0].letter.to.trim() : ""
  const who = s.forMe ? "a tu casa" : to ? `a ${to}` : "a destino"

  async function choose(dest: { label: string; detail: string; pos: LatLng }) {
    sound.play("tap")
    setLoading(true)
    const start = nearestPoint(dest.pos)
    const origin = { name: "Punto de partida", pos: start.pos }
    set({ dest, origin, route: null })
    const route = await fetchRoute(start.pos, dest.pos)
    set({ dest, origin, route })
    setLoading(false)
    sound.play("sparkle")
  }

  // El regalo recorre el camino una y otra vez, despacito
  useEffect(() => {
    if (!s.route) return
    let t0 = performance.now()
    const loop = (now: number) => {
      let k = (now - t0) / 7000
      if (k > 1.25) {
        t0 = now
        k = 0
      }
      setProgress(Math.min(1, k))
      raf.current = requestAnimationFrame(loop)
    }
    raf.current = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf.current)
  }, [s.route])

  const path = s.route?.path
  const markers = useMemo(() => {
    const list: { id: string; pos: LatLng; kind: "point" | "home" | "gift"; label?: string; active?: boolean }[] = []
    if (s.origin) list.push({ id: "origen", pos: s.origin.pos, kind: "point", label: "Desde acá sale tu regalo", active: true })
    if (s.dest) list.push({ id: "destino", pos: s.dest.pos, kind: "home", label: s.dest.detail })
    if (path && path.length > 1) list.push({ id: "regalo", pos: pointAlong(path, progress), kind: "gift" })
    return list
  }, [s.origin, s.dest, path, progress])

  const night = s.slot === "noche"
  const km = s.route ? Math.round(s.route.km * 10) / 10 : 0

  return (
    <div className="grid gap-6 pb-10 small:grid-cols-[minmax(0,1fr)_380px] small:items-start">
      <div className="flex flex-col gap-4">
        <div className="relative overflow-hidden rounded-[32px] ring-1 ring-[rgba(245,230,210,0.12)]">
          <DemoMap
            markers={markers}
            path={path}
            progress={progress}
            height={440}
            fitKey={`${s.dest?.label ?? ""}-${s.route ? "r" : ""}`}
            onMapClick={(pos) => choose({ label: "Punto del mapa", detail: "El lugar que marcaste en el mapa", pos })}
          />
          {!s.dest && (
            <div className="pointer-events-none absolute inset-x-0 bottom-4 z-[500] flex justify-center">
              <span className="rounded-full bg-[rgba(42,3,34,0.85)] px-4 py-2 text-xs font-semibold text-[var(--brand-ivory)]">Tocá el mapa para marcar la dirección</span>
            </div>
          )}
        </div>
        {s.route && (
          <ol className="xp-rise grid grid-cols-3 gap-2 text-center text-xs">
            {[
              { t: "Sale del punto de partida", d: s.cart.length > 1 ? `${s.cart.length} cajas armadas` : "Caja armada y cerrada" },
              { t: "Viaja con Todo Envío", d: `${km.toLocaleString("es-AR")} km · ${s.route.minutes} min` },
              { t: `Llega ${who}`, d: "Con el código de entrega" },
            ].map((x, i) => (
              <li key={i} className={`rounded-2xl p-3 ${progress >= i / 2 ? "bg-[rgba(254,194,3,0.12)] text-[var(--brand-ivory)]" : "bg-[rgba(245,230,210,0.05)] text-[rgba(245,230,210,0.6)]"}`}>
                <div className="font-semibold">{x.t}</div>
                <div className="mt-0.5 opacity-75">{x.d}</div>
              </li>
            ))}
          </ol>
        )}
      </div>

      <aside className="flex flex-col gap-5">
        <ChispitaSays
          text={
            s.route
              ? `¡Listo! Tu regalo sale del punto más cercano y viaja ${who}: ${km.toLocaleString("es-AR")} km, unos ${s.route.minutes} minutos en moto.`
              : `Ahora el viaje. Tu regalo sale de un punto de partida cerca y llega ${who}. ¿A dónde lo mandamos?`
          }
        />
        <div className="flex flex-col gap-3 rounded-[28px] xp-glass p-5">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[rgba(245,230,210,0.6)]">Dirección de ejemplo</span>
          <div className="flex flex-col gap-2">
            {SAMPLE_ADDRESSES.map((a) => (
              <button
                key={a.label}
                type="button"
                onClick={() => choose(a)}
                aria-pressed={s.dest?.label === a.label}
                className={`flex items-center justify-between rounded-2xl px-4 py-3 text-left text-sm transition ${s.dest?.label === a.label ? "bg-[var(--brand-ivory)] text-[var(--brand-primary)]" : "bg-[rgba(245,230,210,0.06)] hover:bg-[rgba(245,230,210,0.12)]"}`}
              >
                <span>
                  <span className="block font-semibold">{a.label}</span>
                  <span className="opacity-70">{a.detail}</span>
                </span>
                {s.dest?.label === a.label && <span aria-hidden>✓</span>}
              </button>
            ))}
          </div>
          <span className="mt-2 text-xs font-semibold uppercase tracking-[0.14em] text-[rgba(245,230,210,0.6)]">¿Cuándo?</span>
          <div className="grid grid-cols-2 gap-2">
            {(["hoy", "manana"] as const).map((d) => (
              <button key={d} type="button" onClick={() => set({ day: d })} aria-pressed={s.day === d} className={`rounded-2xl py-2.5 text-sm font-semibold ${s.day === d ? "bg-[var(--brand-ivory)] text-[var(--brand-primary)]" : "bg-[rgba(245,230,210,0.06)]"}`}>
                {d === "hoy" ? "Hoy" : "Mañana"}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {DELIVERY_SLOTS.map((sl) => (
              <button key={sl.id} type="button" onClick={() => set({ slot: sl.id })} aria-pressed={s.slot === sl.id} className={`flex flex-col rounded-2xl py-2.5 text-sm ${s.slot === sl.id ? "bg-[var(--brand-ivory)] text-[var(--brand-primary)]" : "bg-[rgba(245,230,210,0.06)]"}`}>
                <span className="font-semibold">{sl.name}</span>
                <span className="text-[11px] opacity-70">{sl.hours}</span>
              </button>
            ))}
          </div>
        </div>

        {(s.route || loading) && (
          <div className="xp-rise flex flex-col gap-2 rounded-[24px] bg-[rgba(245,230,210,0.06)] p-5 text-sm">
            {loading ? (
              <div className="flex items-center gap-3">
                <div className="xp-loader !h-6 !w-6 !border-2" /> Calculando el camino…
              </div>
            ) : (
              s.route && (
                <>
                  <div className="flex justify-between">
                    <span className="text-[rgba(245,230,210,0.7)]">Envío con Todo Envío</span>
                    <span className="font-semibold">{money(totals.shipping)}</span>
                  </div>
                  <p className="text-xs text-[rgba(245,230,210,0.55)]">
                    {km <= 3 ? `Tarifa fija hasta 3 km (${km.toLocaleString("es-AR")} km).` : `${km.toLocaleString("es-AR")} km × ${money(night ? TODO_ENVIO_RATE.night : TODO_ENVIO_RATE.day)} ${night ? "de noche" : "de día"}.`}
                    {s.route.real ? " Camino real por calles." : " Distancia estimada."}
                  </p>
                  <div className="mt-2 flex justify-between border-t border-[rgba(245,230,210,0.12)] pt-3 text-base">
                    <span>Total</span>
                    <span className="font-bold text-[var(--brand-accent)]">{money(totals.total)}</span>
                  </div>
                </>
              )
            )}
          </div>
        )}
        <GoldButton onClick={next} disabled={!s.route || !s.cart.length}>
          Ir a pagar <span aria-hidden>→</span>
        </GoldButton>
      </aside>
    </div>
  )
}
