"use client"

import { useEffect, useMemo, useRef, useState } from "react"

import Logo from "@modules/common/components/logo"
import DemoMap, { MapMarker, pointAlong } from "./demo-map"
import { fetchRoute, pointById, SAMPLE_ADDRESSES, TODO_ENVIO_STATES } from "./data"
import { useDemo } from "./state"
import { Btn, ChispaSays, FakeQr, GiftBoxArt, Screen } from "./ui"

/* ---------------------------------- Después del pago: la operación ---------------------------------- */

export function OpsScreen() {
  const { s } = useDemo()
  const point = pointById(s.point)
  const steps =
    s.mode === "envio"
      ? [
          { t: "Pago aprobado", d: `Mercado Pago confirmó el pedido ${s.codes.order}.` },
          { t: "Punto con stock", d: `Se asignó el ${point.name}: tiene todo y es el más cercano.` },
          { t: "Preparar caja", d: "Arman la caja, ponen el relleno, la cinta y la tarjeta con el QR." },
          { t: "Listo para retiro", d: "La caja queda cerrada y lista en el mostrador." },
          { t: "Envío creado en Todo Envío", d: `RegalarIA crea el envío por la API de Todo Envío. Seguimiento ${s.codes.tracking}.` },
          { t: "Repartidor asignado", d: "Todo Envío se lo ofrece al repartidor más cercano y él acepta." },
        ]
      : [
          { t: "Pago aprobado", d: `Mercado Pago confirmó el pedido ${s.codes.order}.` },
          { t: "Punto elegido", d: `El ${point.name} reserva los productos.` },
          { t: "Preparar caja", d: "Arman la caja, ponen el relleno, la cinta y la tarjeta con el QR." },
          { t: "Lista para retirar", d: `Te avisamos por mail con tu código ${s.codes.pickup}.` },
        ]
  const [done, setDone] = useState(0)
  useEffect(() => {
    setDone(0)
    const id = setInterval(() => setDone((d) => (d >= steps.length ? d : d + 1)), 1100)
    return () => clearInterval(id)
  }, [steps.length])

  return (
    <Screen title="Qué pasa después del pago">
      <div className="grid gap-5 small:grid-cols-[1.3fr_1fr]">
        <ol className="flex flex-col gap-2">
          {steps.map((st, i) => {
            const ok = i < done
            const now = i === done
            return (
              <li
                key={st.t}
                className={`flex gap-3 rounded-2xl border p-3 transition ${
                  ok ? "border-transparent bg-[var(--brand-primary-soft)]" : now ? "border-[var(--brand-accent)] bg-white" : "border-ui-border-base bg-white opacity-50"
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${
                    ok ? "bg-[var(--brand-primary)] text-[var(--brand-accent)]" : "bg-[var(--brand-stone)] text-ui-fg-muted"
                  }`}
                >
                  {ok ? "✓" : i + 1}
                </span>
                <span>
                  <span className="block text-sm font-semibold">{st.t}</span>
                  <span className="block text-xs text-ui-fg-subtle">{st.d}</span>
                </span>
              </li>
            )
          })}
        </ol>
        <div className="flex flex-col gap-3">
          <GiftBoxArt ribbon={s.ribbon === "dorado" ? "#d9a520" : s.ribbon === "natural" ? "#c9a77c" : "#4e023f"} />
          <div className="flex items-center gap-3 rounded-2xl bg-white p-3">
            <FakeQr text={s.codes.order} size={72} />
            <span className="text-xs text-ui-fg-subtle">La tarjeta lleva el QR con tu dedicatoria. Quien lo recibe nunca ve el precio.</span>
          </div>
          <ChispaSays size={40}>No tenés que coordinar nada: lo arma el punto y lo mueve {s.mode === "envio" ? "Todo Envío" : "el local"}.</ChispaSays>
        </div>
      </div>
    </Screen>
  )
}

/* ---------------------------------- Seguimiento en vivo (Todo Envío) ---------------------------------- */

export function TrackingScreen() {
  const { s, set } = useDemo()
  const point = pointById(s.point)
  const [t, setT] = useState(0)
  const [running, setRunning] = useState(false)
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)

  // Si se llegó sin dirección (saltando pasos), usa una de ejemplo
  useEffect(() => {
    if (!s.route) {
      const a = SAMPLE_ADDRESSES[0]
      fetchRoute(point.pos, a.pos).then((route) => set({ route, dest: s.dest ?? { pos: a.pos, label: a.detail } }))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const start = () => {
    if (timer.current) clearInterval(timer.current)
    setT(0)
    setRunning(true)
    timer.current = setInterval(() => {
      setT((v) => {
        if (v >= 1) {
          if (timer.current) clearInterval(timer.current)
          setRunning(false)
          return 1
        }
        return Math.min(1, v + 0.012)
      })
    }, 120)
  }
  useEffect(() => {
    start()
    return () => {
      if (timer.current) clearInterval(timer.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.route])

  // Fases: 0–0.12 ofertado, hasta 0.3 yendo al punto, 0.35 retirado, hasta 1 en camino, 1 entregado
  const stateIdx = t >= 1 ? 4 : t > 0.35 ? 3 : t > 0.3 ? 2 : t > 0.12 ? 1 : 0
  const travel = t <= 0.35 ? 0 : (t - 0.35) / 0.65
  const path = useMemo(() => s.route?.path ?? [], [s.route])
  const markers = useMemo<MapMarker[]>(() => {
    // Antes de retirar, el repartidor se acerca al punto; después sigue el recorrido
    const approach = 1 - Math.min(1, t / 0.3)
    const moto = stateIdx >= 3 ? pointAlong(path, travel) : { lat: point.pos.lat + 0.004 * approach, lng: point.pos.lng - 0.006 * approach }
    return [
      { id: "punto", pos: point.pos, kind: "point", label: point.name, active: true },
      ...(s.dest ? [{ id: "dest", pos: s.dest.pos, kind: "home" as const, label: "Entrega" }] : []),
      ...(stateIdx >= 1 && stateIdx < 4 ? [{ id: "moto", pos: moto, kind: "moto" as const, label: "Repartidor" }] : []),
    ]
  }, [point, s.dest, stateIdx, t, path, travel])
  const minutesLeft = s.route ? Math.max(0, Math.round(s.route.minutes * (1 - travel))) : 0

  return (
    <Screen title="Seguí tu regalo en vivo">
      <div className="grid gap-5 small:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-2">
          <DemoMap markers={markers} path={path} progress={stateIdx >= 3 ? travel : 0} fitKey={`track-${s.route?.km}`} height={330} />
          <div className="flex items-center justify-between text-xs text-ui-fg-subtle">
            <span>
              Seguimiento: <b>todoenvio.com.ar/seguimiento/{s.codes.tracking}</b>
            </span>
            <button type="button" onClick={start} disabled={running} className="underline disabled:opacity-40">
              Repetir viaje
            </button>
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <div className="rounded-2xl bg-[var(--brand-primary)] p-4 text-[var(--brand-ivory)]">
            <div className="text-xs uppercase tracking-[0.14em] text-[rgba(245,230,210,0.6)]">Estado</div>
            <div className="font-display text-2xl text-[var(--brand-accent)]">{TODO_ENVIO_STATES[stateIdx].label}</div>
            <div className="text-sm">{stateIdx === 3 ? `Llega en ~${minutesLeft} min` : TODO_ENVIO_STATES[stateIdx].detail}</div>
          </div>
          <ol className="flex flex-col gap-1.5">
            {TODO_ENVIO_STATES.map((st, i) => (
              <li key={st.id} className={`flex items-center gap-2 text-sm ${i <= stateIdx ? "" : "opacity-40"}`}>
                <span className={`h-2.5 w-2.5 rounded-full ${i < stateIdx ? "bg-[var(--brand-primary)]" : i === stateIdx ? "bg-[var(--brand-accent)] ring-4 ring-[rgba(254,194,3,0.3)]" : "bg-[var(--brand-stone)]"}`} />
                {st.label}
              </li>
            ))}
          </ol>
          <div className="rounded-2xl border border-dashed border-[var(--brand-primary)] p-3 text-sm">
            Código de entrega: <b className="text-lg tracking-[0.3em]">{s.codes.delivery}</b>
            <div className="text-xs text-ui-fg-subtle">{s.recipient.name} se lo dice al repartidor al recibir. Así Todo Envío confirma que llegó a la persona correcta.</div>
          </div>
          {stateIdx === 4 && (
            <div className="rounded-2xl bg-[var(--brand-primary-soft)] p-3 text-sm">
              <b>Mail al comprador:</b> “Tu regalo para {s.recipient.name} llegó 🎁”
            </div>
          )}
        </div>
      </div>
    </Screen>
  )
}

/* ---------------------------------- Lista para retirar ---------------------------------- */

export function PickupReadyScreen() {
  const { s } = useDemo()
  const point = pointById(s.point)
  const markers = useMemo<MapMarker[]>(() => [{ id: point.id, pos: point.pos, kind: "pick", label: point.name, active: true }], [point])
  return (
    <Screen title="Tu regalo está listo para retirar">
      <div className="grid gap-5 small:grid-cols-[1fr_1.2fr]">
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-[var(--brand-primary)] p-5 text-center text-[var(--brand-ivory)]">
          <span className="text-xs uppercase tracking-[0.14em] text-[rgba(245,230,210,0.6)]">Mostrá este código en el local</span>
          <FakeQr text={s.codes.pickup} size={170} />
          <span className="font-display text-2xl tracking-[0.2em] text-[var(--brand-accent)]">{s.codes.pickup}</span>
          <span className="text-xs">También te lo mandamos por mail.</span>
        </div>
        <div className="flex flex-col gap-3">
          <DemoMap markers={markers} fitKey="retiro" height={220} />
          <div className="rounded-2xl bg-white p-4 text-sm">
            <b>{point.name}</b>
            <div className="text-ui-fg-subtle">{point.address}</div>
            <div className="text-ui-fg-subtle">{point.hours}</div>
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${point.pos.lat},${point.pos.lng}`}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-block text-[var(--brand-primary)] underline"
            >
              Cómo llegar
            </a>
          </div>
          <ChispaSays size={40}>La caja ya está cerrada, con la cinta y la tarjeta. Pasás, mostrás el código y te la llevás.</ChispaSays>
        </div>
      </div>
    </Screen>
  )
}

/* ---------------------------------- El destinatario descubre el mensaje ---------------------------------- */

export function RecipientScreen() {
  const { s } = useDemo()
  const [scanned, setScanned] = useState(false)
  return (
    <Screen title="Quien recibe escanea el QR">
      <div className="grid items-center gap-6 small:grid-cols-2">
        <div className="flex flex-col items-center gap-3">
          <div className="rounded-2xl border border-[#e9c8b4] bg-[#fffaf3] p-4 text-center shadow-sm">
            <div className="mb-2 text-[11px] uppercase tracking-[0.14em] text-ui-fg-muted">Tarjeta dentro de la caja</div>
            <FakeQr text={s.codes.order} size={130} />
            <div className="mt-2 text-xs text-ui-fg-subtle">Escaneá para ver tu mensaje</div>
          </div>
          {!scanned && (
            <Btn kind="accent" onClick={() => setScanned(true)}>
              Simular escaneo
            </Btn>
          )}
        </div>
        <div className="mx-auto w-[260px] rounded-[36px] border-[10px] border-[#2b0a24] bg-[var(--brand-paper)] p-1 shadow-xl">
          <div className="min-h-[420px] overflow-hidden rounded-[26px]">
            {scanned ? (
              <div className="flex min-h-[420px] flex-col items-center gap-3 bg-[var(--brand-primary-soft)] p-5 text-center">
                <Logo size={56} />
                <span className="text-[11px] uppercase tracking-[0.14em] text-[var(--brand-primary)]">Te hicieron un regalo</span>
                <span className="font-display text-xl">Hola, {s.recipient.name}</span>
                <p className="rounded-2xl bg-white p-4 font-display text-base leading-snug text-[var(--brand-primary)] shadow-sm">
                  {s.dedication.trim() || "Feliz cumple. Que este año te traiga calma, risas y muchos momentos para vos."}
                </p>
                <span className="text-[11px] text-ui-fg-muted">No necesitás registrarte. No se muestra ningún precio.</span>
                <span className="mt-auto rounded-full bg-[var(--brand-primary)] px-4 py-2 text-xs font-semibold text-[var(--brand-paper)]">Conocé RegalarIA</span>
              </div>
            ) : (
              <div className="flex min-h-[420px] items-center justify-center bg-[#1b1b1f] p-6 text-center text-xs text-white/70">
                Cámara del celular apuntando al QR…
              </div>
            )}
          </div>
        </div>
      </div>
    </Screen>
  )
}

/* ---------------------------------- Volver: Mi cuenta ---------------------------------- */

export function AfterScreen() {
  const { s } = useDemo()
  const [scheduled, setScheduled] = useState(false)
  return (
    <Screen title="La emoción continúa">
      <div className="grid gap-5 small:grid-cols-2">
        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-ui-fg-muted">Tus mails</span>
          {[
            { t: s.mode === "envio" ? `Tu regalo para ${s.recipient.name} llegó` : "Retiraste tu regalo", d: s.mode === "envio" ? "Al confirmarse la entrega en Todo Envío" : "Al mostrar el código en el local", when: "Hoy" },
            { t: "Gracias por regalar con RegalarIA", d: "Un solo mail de agradecimiento, 24 h después", when: "Mañana" },
            { t: `Se viene el cumple de ${s.recipient.name}`, d: "Recordatorio 7 días antes de la fecha guardada", when: "En 1 año" },
          ].map((m) => (
            <div key={m.t} className="flex items-start gap-3 rounded-2xl border border-ui-border-base bg-white p-3">
              <span className="mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--brand-accent)]" />
              <span className="flex-1">
                <span className="block text-sm font-semibold">{m.t}</span>
                <span className="block text-xs text-ui-fg-subtle">{m.d}</span>
              </span>
              <span className="text-[11px] text-ui-fg-muted">{m.when}</span>
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-3">
          <span className="text-xs font-semibold uppercase tracking-wide text-ui-fg-muted">Mi cuenta · Personas importantes</span>
          <div className="rounded-2xl bg-[var(--brand-stone)] p-4">
            <div className="flex items-center justify-between">
              <b>{s.recipient.name}</b>
              <span className="text-xs text-ui-fg-subtle">Cumple · 12 de marzo</span>
            </div>
            <div className="mt-1 text-xs text-ui-fg-subtle">Aviso 7 días antes · Le gustó: vela, chocolate</div>
            <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[10px]">
              {Array.from({ length: 28 }, (_, i) => (
                <span key={i} className={`rounded-md py-1 ${i === 11 ? "bg-[var(--brand-primary)] font-bold text-[var(--brand-accent)]" : i === 4 ? "bg-[#fff1bf]" : "bg-white"}`}>
                  {i + 1}
                </span>
              ))}
            </div>
            <div className="mt-1 text-[10px] text-ui-fg-muted">Marzo · el 5 llega el recordatorio, el 12 es el cumple</div>
          </div>
          {scheduled ? (
            <div className="rounded-2xl bg-[var(--brand-primary)] p-4 text-sm text-[var(--brand-ivory)]">
              ✓ Próximo regalo programado para el <b>12 de marzo</b>. Te pedimos confirmación una semana antes.
            </div>
          ) : (
            <Btn kind="accent" onClick={() => setScheduled(true)}>
              Programar el regalo del año que viene
            </Btn>
          )}
        </div>
      </div>
    </Screen>
  )
}
