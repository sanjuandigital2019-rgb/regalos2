"use client"

import { useEffect, useMemo, useState } from "react"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Chispa from "@modules/guide/chispa"
import { comboById, comboPrice, giftByHandle, money } from "./catalog"
import ComboArt from "./combo-art"
import DateForm from "./date-form"
import { argentineDates, DATE_KIND_LABEL, daysUntil, SavedDate, useDates, useOrders, useProfile } from "./local"

const MONTHS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"]
const WEEK = ["L", "M", "M", "J", "V", "S", "D"]
const KIND_COLOR: Record<string, string> = { birthday: "#4e023f", anniversary: "#b3477f", other: "#e0a800", ar: "#9a8a94" }
const KIND_COMBO: Record<string, string> = { birthday: "vos-dulce", anniversary: "adultos-brindis", other: "mujer-verde" }
const STATUS: Record<string, string> = { pagado: "Pagado", armando: "Armando la caja", en_camino: "En camino", entregado: "Entregado" }

type CalEvent = { id: string; day: number; month: number; title: string; kind: string; combo: string; mine: boolean; date?: SavedDate }

/** Panel del cliente: el calendario de fechas importantes, los avisos y sus regalos */
export default function ClientPanel() {
  const [profile, setProfile, loaded] = useProfile()
  const [dates, setDates] = useDates()
  const [orders] = useOrders()
  const [view, setView] = useState(() => ({ y: 2026, m: 0 }))
  const [selected, setSelected] = useState<number | null>(null)
  const [adding, setAdding] = useState(false)
  const [follow, setFollow] = useState<Record<string, boolean>>({ "san-valentin": true, padre: true, amigo: true, infancias: true, madre: true, navidad: true })
  const [name, setName] = useState("")

  useEffect(() => {
    const d = new Date()
    setView({ y: d.getFullYear(), m: d.getMonth() })
  }, [])

  const events = useMemo<CalEvent[]>(() => {
    const mine = dates.map((d) => ({ id: d.id, day: d.day, month: d.month, title: `${d.label} de ${d.person}`, kind: d.kind, combo: KIND_COMBO[d.kind], mine: true, date: d }))
    const ar = argentineDates(view.y)
      .filter((x) => follow[x.id])
      .map((x) => ({ id: x.id, day: x.date.getDate(), month: x.date.getMonth() + 1, title: x.label, kind: "ar", combo: x.combo, mine: false }))
    return [...mine, ...ar]
  }, [dates, follow, view.y])

  const upcoming = useMemo(
    () => events.map((e) => ({ ...e, left: daysUntil(e.month, e.day) })).sort((a, b) => a.left - b.left).slice(0, 6),
    [events]
  )

  if (!loaded) return <div className="min-h-[60vh]" />

  if (!profile) {
    return (
      <div className="content-container flex min-h-[70vh] flex-col items-center justify-center gap-6 py-16 text-center">
        <Chispa size={96} className="xp-float" />
        <h1 className="font-serif-xp max-w-xl text-5xl font-semibold leading-tight text-[var(--brand-ink)]">Tus fechas importantes, en un solo lugar</h1>
        <p className="max-w-md text-lg text-[var(--brand-muted)]">Entrá con tu cuenta de Google y te avisamos antes de cada cumpleaños o aniversario, con ideas listas para regalar.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const n = name.trim() || "Invitado"
            setProfile({ name: n, email: "invitado@ejemplo.com", avatar: n.charAt(0).toUpperCase(), consent: false })
          }}
          className="flex w-full max-w-sm flex-col gap-3"
        >
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tu nombre (demo)" className="rounded-full border border-[var(--brand-line)] bg-white px-5 py-3 text-center outline-none focus:border-[var(--brand-primary)]" />
          <button type="submit" className="flex min-h-[52px] items-center justify-center gap-3 rounded-full bg-white font-semibold text-[#1f1f1f] shadow-[0_10px_30px_-14px_rgba(43,10,36,0.5)] ring-1 ring-[var(--brand-line)]">
            <span className="text-lg font-bold text-[#4285f4]">G</span> Continuar con Google
          </button>
          <span className="text-xs text-[var(--brand-muted)]">En la demo el ingreso es simulado.</span>
        </form>
      </div>
    )
  }

  // Calendario del mes (empieza en lunes)
  const first = new Date(view.y, view.m, 1)
  const offset = (first.getDay() + 6) % 7
  const days = new Date(view.y, view.m + 1, 0).getDate()
  const cells = Array.from({ length: Math.ceil((offset + days) / 7) * 7 }, (_, i) => i - offset + 1)
  const today = new Date()
  const monthEvents = events.filter((e) => e.month === view.m + 1)
  const selectedEvents = selected ? monthEvents.filter((e) => e.day === selected) : []
  const move = (d: number) => {
    setSelected(null)
    setView((v) => {
      const m = v.m + d
      return { y: v.y + Math.floor(m / 12), m: ((m % 12) + 12) % 12 }
    })
  }
  const next = upcoming[0]

  return (
    <div className="content-container flex flex-col gap-8 py-10 small:py-14">
      <header className="flex flex-col justify-between gap-6 small:flex-row small:items-end">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--brand-primary)] text-2xl font-bold text-[var(--brand-accent)]">{profile.avatar}</span>
          <div>
            <span className="brand-eyebrow">Mi RegalarIA</span>
            <h1 className="font-serif-xp text-4xl font-semibold text-[var(--brand-ink)] small:text-5xl">Hola, {profile.name.split(" ")[0]}</h1>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <LocalizedClientLink href="/experiencia" className="brand-btn">
            Armar un regalo
          </LocalizedClientLink>
          <button type="button" onClick={() => setProfile(null)} className="brand-btn-ghost">
            Salir
          </button>
        </div>
      </header>

      {next && (
        <section className="brand-plum relative grid gap-6 overflow-hidden rounded-[32px] p-6 small:grid-cols-[minmax(0,1fr)_320px] small:p-9" aria-label="Lo próximo">
          <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[rgba(254,194,3,0.2)] blur-3xl" />
          <div className="relative flex flex-col gap-4">
            <span className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--brand-accent)]">Lo que viene</span>
            <h2 className="font-serif-xp text-4xl font-semibold leading-tight text-[var(--brand-ivory)] small:text-5xl">
              {next.left === 0 ? "¡Es hoy! " : next.left === 1 ? "Mañana: " : `En ${next.left} días: `}
              <em className="text-[var(--brand-accent)]">{next.title}</em>
            </h2>
            <div className="flex items-start gap-3">
              <Chispa size={52} className="shrink-0" />
              <p className="text-[rgba(245,230,210,0.85)]">
                Te preparé una idea: «{comboById(next.combo)?.name}». Si lo pedís {next.left > 1 ? "con tiempo, llega justo el día" : "hoy, llega en el día"}.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <LocalizedClientLink href={`/experiencia?combo=${next.combo}`} className="brand-btn-accent">
                Regalar «{comboById(next.combo)?.name}» →
              </LocalizedClientLink>
            </div>
          </div>
          {comboById(next.combo) && (
            <div className="relative overflow-hidden rounded-[24px]">
              <ComboArt combo={comboById(next.combo)!} className="aspect-[4/3] w-full" />
              <div className="absolute bottom-3 left-3 rounded-full bg-white/90 px-3 py-1 text-sm font-bold text-[var(--brand-primary)]">{money(comboPrice(comboById(next.combo)!))}</div>
            </div>
          )}
        </section>
      )}

      <div className="grid gap-6 small:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        {/* Calendario */}
        <section className="rounded-[28px] bg-white p-5 shadow-[0_24px_60px_-40px_rgba(43,10,36,0.45)] ring-1 ring-[var(--brand-line)] small:p-7" aria-label="Calendario">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="font-serif-xp text-3xl font-semibold text-[var(--brand-ink)]">
              {MONTHS[view.m]} <span className="text-[var(--brand-muted)]">{view.y}</span>
            </h2>
            <div className="flex gap-2">
              <button type="button" onClick={() => move(-1)} aria-label="Mes anterior" className="flex h-10 w-10 items-center justify-center rounded-full ring-1 ring-[var(--brand-line)] hover:bg-[var(--brand-primary-soft)]">
                ←
              </button>
              <button type="button" onClick={() => move(1)} aria-label="Mes siguiente" className="flex h-10 w-10 items-center justify-center rounded-full ring-1 ring-[var(--brand-line)] hover:bg-[var(--brand-primary-soft)]">
                →
              </button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-[var(--brand-muted)]">
            {WEEK.map((w, i) => (
              <div key={i} className="py-2">
                {w}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((d, i) => {
              const inMonth = d >= 1 && d <= days
              const evs = inMonth ? monthEvents.filter((e) => e.day === d) : []
              const isToday = inMonth && today.getFullYear() === view.y && today.getMonth() === view.m && today.getDate() === d
              const isSel = selected === d
              return (
                <button
                  key={i}
                  type="button"
                  disabled={!inMonth}
                  onClick={() => setSelected(isSel ? null : d)}
                  aria-label={inMonth ? `${d} de ${MONTHS[view.m]}${evs.length ? `: ${evs.map((e) => e.title).join(", ")}` : ""}` : undefined}
                  className={`relative flex aspect-square flex-col items-center justify-start rounded-2xl pt-2 text-sm transition ${
                    !inMonth ? "invisible" : isSel ? "bg-[var(--brand-primary)] text-[var(--brand-ivory)]" : evs.length ? "bg-[var(--brand-primary-soft)] font-semibold text-[var(--brand-ink)] hover:ring-2 hover:ring-[var(--brand-primary)]" : "text-[var(--brand-ink)] hover:bg-[var(--brand-paper)]"
                  } ${isToday && !isSel ? "ring-2 ring-[var(--brand-accent)]" : ""}`}
                >
                  {inMonth ? d : ""}
                  {evs.length > 0 && (
                    <span className="absolute bottom-1.5 flex gap-1">
                      {evs.slice(0, 3).map((e) => (
                        <span key={e.id} className="h-1.5 w-1.5 rounded-full" style={{ background: isSel ? "#fec203" : KIND_COLOR[e.kind] }} />
                      ))}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
          <div className="mt-4 flex flex-wrap gap-4 text-xs text-[var(--brand-muted)]">
            {[
              ["birthday", "Cumpleaños"],
              ["anniversary", "Aniversario"],
              ["other", "Otra fecha"],
              ["ar", "Fechas de todos"],
            ].map(([k, l]) => (
              <span key={k} className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ background: KIND_COLOR[k] }} />
                {l}
              </span>
            ))}
          </div>
          {selected && (
            <div className="xp-fade mt-5 rounded-2xl bg-[var(--brand-paper)] p-4">
              <div className="mb-2 text-sm font-semibold text-[var(--brand-ink)]">
                {selected} de {MONTHS[view.m].toLowerCase()}
              </div>
              {selectedEvents.length ? (
                <ul className="flex flex-col gap-2">
                  {selectedEvents.map((e) => (
                    <li key={e.id} className="flex items-center justify-between gap-3 text-sm">
                      <span>{e.title}</span>
                      <LocalizedClientLink href={`/experiencia?combo=${e.combo}`} className="font-semibold text-[var(--brand-primary)] hover:underline">
                        Regalar →
                      </LocalizedClientLink>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-[var(--brand-muted)]">Nada guardado este día.</p>
              )}
            </div>
          )}
        </section>

        {/* Próximas fechas y alta */}
        <div className="flex flex-col gap-6">
          <section className="rounded-[28px] bg-white p-5 ring-1 ring-[var(--brand-line)] small:p-7" aria-label="Próximas fechas">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="font-serif-xp text-3xl font-semibold text-[var(--brand-ink)]">Próximas fechas</h2>
              <button type="button" onClick={() => setAdding((a) => !a)} className="rounded-full bg-[var(--brand-primary)] px-4 py-2 text-sm font-semibold text-[var(--brand-ivory)]">
                {adding ? "Cerrar" : "+ Agregar"}
              </button>
            </div>
            {adding && (
              <div className="xp-fade mb-5 rounded-2xl bg-[var(--brand-paper)] p-4">
                <DateForm tone="light" onSaved={() => setAdding(false)} />
              </div>
            )}
            {upcoming.length ? (
              <ul className="flex flex-col divide-y divide-[var(--brand-line)]">
                {upcoming.map((e) => (
                  <li key={e.id} className="flex items-center gap-4 py-3">
                    <span className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-2xl text-[var(--brand-ivory)]" style={{ background: KIND_COLOR[e.kind] }}>
                      <span className="text-base font-bold leading-none">{e.day}</span>
                      <span className="text-[10px] uppercase">{MONTHS[e.month - 1].slice(0, 3)}</span>
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold text-[var(--brand-ink)]">{e.title}</div>
                      <div className="text-xs text-[var(--brand-muted)]">
                        {e.left === 0 ? "Hoy" : `Faltan ${e.left} días`}
                        {e.date ? ` · te avisamos ${e.date.remind_days_before} día${e.date.remind_days_before > 1 ? "s" : ""} antes` : ""}
                      </div>
                    </div>
                    {e.date ? (
                      <button type="button" onClick={() => setDates((p) => p.filter((x) => x.id !== e.id))} className="text-xs text-[var(--brand-muted)] hover:text-[#b3261e]" aria-label={`Borrar ${e.title}`}>
                        Borrar
                      </button>
                    ) : (
                      <LocalizedClientLink href={`/experiencia?combo=${e.combo}`} className="text-sm font-semibold text-[var(--brand-primary)]">
                        Ideas
                      </LocalizedClientLink>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-[var(--brand-muted)]">Todavía no guardaste fechas. Sumá la primera y te avisamos antes.</p>
            )}
          </section>

          <section className="rounded-[28px] bg-white p-5 ring-1 ring-[var(--brand-line)] small:p-7" aria-label="Fechas que todos recuerdan">
            <h2 className="font-serif-xp mb-1 text-2xl font-semibold text-[var(--brand-ink)]">Avisame también en…</h2>
            <p className="mb-4 text-sm text-[var(--brand-muted)]">Fechas de Argentina que conviene no olvidar.</p>
            <div className="flex flex-wrap gap-2">
              {argentineDates(view.y).map((x) => (
                <button
                  key={x.id}
                  type="button"
                  onClick={() => setFollow((f) => ({ ...f, [x.id]: !f[x.id] }))}
                  aria-pressed={!!follow[x.id]}
                  className={`rounded-full px-4 py-2 text-sm font-semibold transition ${follow[x.id] ? "bg-[var(--brand-primary)] text-[var(--brand-ivory)]" : "bg-[var(--brand-paper)] text-[var(--brand-ink)] ring-1 ring-[var(--brand-line)]"}`}
                >
                  {follow[x.id] ? "✓ " : ""}
                  {x.label}
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>

      <section className="rounded-[28px] bg-white p-5 ring-1 ring-[var(--brand-line)] small:p-7" aria-label="Mis regalos">
        <h2 className="font-serif-xp mb-4 text-3xl font-semibold text-[var(--brand-ink)]">Mis regalos</h2>
        {orders.length ? (
          <ul className="grid gap-3 small:grid-cols-2">
            {orders.slice(0, 6).map((o) => (
              <li key={o.code} className="flex items-center gap-4 rounded-2xl bg-[var(--brand-paper)] p-4">
                <div className="flex -space-x-3">
                  {o.items.slice(0, 3).map((h) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={h} src={`/productos/${h}.svg`} alt="" className="h-11 w-11 rounded-xl ring-2 ring-white" />
                  ))}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-[var(--brand-ink)]">{o.comboName}</div>
                  <div className="text-xs text-[var(--brand-muted)]">
                    {o.code} · {new Date(o.createdAt).toLocaleDateString("es-AR")} · {o.items.map((h) => giftByHandle(h)?.short).join(", ")}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-bold text-[var(--brand-primary)]">{money(o.total)}</div>
                  <div className="text-xs text-[var(--brand-muted)]">{STATUS[o.status]}</div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-[var(--brand-muted)]">Cuando regales algo, lo vas a ver acá con su estado.</p>
        )}
        <p className="mt-5 text-xs text-[var(--brand-muted)]">
          Tus fechas se usan solo para avisarte a vos. {DATE_KIND_LABEL.birthday}, aniversarios y otras fechas se pueden borrar cuando quieras.
        </p>
      </section>
    </div>
  )
}
