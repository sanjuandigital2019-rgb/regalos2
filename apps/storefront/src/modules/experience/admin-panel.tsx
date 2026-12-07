"use client"

import { useEffect, useMemo, useState } from "react"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { BrandLogo } from "@modules/common/components/logo"
import Chispa from "@modules/guide/chispa"
import { AdminOrder, DEFAULT_SUPPLIERS, localInsights, sampleOrders, summarize, Summary } from "./admin-data"
import { analyze, ask } from "./ai"
import { giftByHandle, GIFTS, money } from "./catalog"
import { newId, Supplier, useOrders, useSuppliers } from "./local"
import { resizePhoto, usePhotos } from "./photos"

const TABS = [
  { id: "resumen", name: "Resumen", icon: "◧" },
  { id: "pedidos", name: "Pedidos", icon: "▤" },
  { id: "clientes", name: "Clientes", icon: "☺" },
  { id: "productos", name: "Productos", icon: "▦" },
  { id: "proveedores", name: "Proveedores", icon: "⌂" },
  { id: "chispita", name: "Chispita IA", icon: "✦" },
] as const
type Tab = (typeof TABS)[number]["id"]

const DAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]
// Rampa secuencial ciruela, de claro a oscuro (magnitud = un solo color)
const RAMP = ["#f6edf2", "#e7c9da", "#cf98b8", "#a85a8a", "#7a1a64", "#4e023f"]
const STATUS: Record<string, { label: string; cls: string }> = {
  pagado: { label: "Pagado", cls: "bg-[#eef6ff] text-[#1d4f91]" },
  armando: { label: "Armando", cls: "bg-[#fff6dc] text-[#7a5600]" },
  en_camino: { label: "En camino", cls: "bg-[#f3e4ec] text-[#4e023f]" },
  entregado: { label: "Entregado", cls: "bg-[#e9f6ee] text-[#1e6b45]" },
}

const card = "rounded-[24px] bg-white p-5 ring-1 ring-[var(--brand-line)] shadow-[0_20px_50px_-40px_rgba(43,10,36,0.5)]"
const pct = (n: number) => `${Math.round(n * 100)}%`

type Tip = { x: number; y: number; title: string; value: string } | null

function Tooltip({ tip }: { tip: Tip }) {
  if (!tip) return null
  return (
    <div className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-[115%] rounded-xl bg-[var(--brand-ink)] px-3 py-2 text-xs text-white shadow-lg" style={{ left: tip.x, top: tip.y }}>
      <div className="opacity-70">{tip.title}</div>
      <div className="text-sm font-semibold">{tip.value}</div>
    </div>
  )
}

function Kpi({ label, value, delta, hint }: { label: string; value: string; delta?: number; hint?: string }) {
  return (
    <div className={card}>
      <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--brand-muted)]">{label}</div>
      <div className="mt-2 text-3xl font-bold tracking-tight text-[var(--brand-ink)]">{value}</div>
      {delta !== undefined && (
        <div className={`mt-1 text-xs font-semibold ${delta >= 0 ? "text-[#1e6b45]" : "text-[#b3261e]"}`}>
          {delta >= 0 ? "▲" : "▼"} {Math.abs(Math.round(delta * 100))}% vs. 30 días anteriores
        </div>
      )}
      {hint && <div className="mt-1 text-xs text-[var(--brand-muted)]">{hint}</div>}
    </div>
  )
}

/** Ventas por día: barras finas de un solo color, con el valor al pasar el mouse */
function DailyBars({ data, onTip }: { data: Summary["byDay"]; onTip: (t: Tip) => void }) {
  const max = Math.max(...data.map((d) => d.total), 1)
  const W = 720
  const H = 220
  const pad = { l: 44, b: 24, t: 10 }
  const bw = (W - pad.l) / data.length
  const ticks = [0, 0.5, 1].map((k) => k * max)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Ventas por día, últimos 30 días">
      {ticks.map((t) => {
        const y = H - pad.b - (t / max) * (H - pad.b - pad.t)
        return (
          <g key={t}>
            <line x1={pad.l} x2={W} y1={y} y2={y} stroke="#eadbc8" strokeDasharray={t ? "3 4" : undefined} />
            <text x={pad.l - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#6d5466">
              {t >= 1000 ? `${Math.round(t / 1000)}k` : 0}
            </text>
          </g>
        )
      })}
      {data.map((d, i) => {
        const h = Math.max(2, (d.total / max) * (H - pad.b - pad.t))
        const x = pad.l + i * bw + 2
        const w = Math.max(3, bw - 4)
        const y = H - pad.b - h
        const date = new Date(d.date + "T12:00:00")
        return (
          <g key={d.date}>
            <path d={`M${x},${H - pad.b} V${y + 4} Q${x},${y} ${x + 4},${y} H${x + w - 4} Q${x + w},${y} ${x + w},${y + 4} V${H - pad.b} Z`} fill={i === data.length - 1 ? "#e0a800" : "#7a1a64"} />
            <rect
              x={pad.l + i * bw}
              y={pad.t}
              width={bw}
              height={H - pad.b - pad.t}
              fill="transparent"
              onMouseMove={(e) => onTip({ x: e.clientX, y: e.clientY, title: date.toLocaleDateString("es-AR", { weekday: "short", day: "numeric", month: "short" }), value: `${money(d.total)} · ${d.count} pedidos` })}
              onMouseLeave={() => onTip(null)}
            />
            {i % 5 === 0 && (
              <text x={x + w / 2} y={H - 6} textAnchor="middle" fontSize="11" fill="#6d5466">
                {date.getDate()}/{date.getMonth() + 1}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}

/** Mapa de calor: cuántos pedidos entran en cada hora de cada día de la semana */
function Heatmap({ heat, onTip }: { heat: number[][]; onTip: (t: Tip) => void }) {
  const max = Math.max(...heat.flat(), 1)
  const hours = Array.from({ length: 24 }, (_, h) => h).filter((h) => h >= 7 || h <= 1)
  const order = [...hours.filter((h) => h >= 7), ...hours.filter((h) => h <= 1)]
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[560px]">
        <div className="grid gap-[2px]" style={{ gridTemplateColumns: `40px repeat(${order.length}, minmax(0,1fr))` }}>
          <div />
          {order.map((h) => (
            <div key={h} className="pb-1 text-center text-[10px] text-[var(--brand-muted)]">
              {h % 3 === 0 ? `${h}h` : ""}
            </div>
          ))}
          {heat.map((row, d) => (
            <div key={d} className="contents">
              <div className="flex items-center text-[11px] font-semibold text-[var(--brand-muted)]">{DAYS[d]}</div>
              {order.map((h) => {
                const v = row[h]
                const step = v === 0 ? 0 : Math.min(RAMP.length - 1, 1 + Math.floor((v / max) * (RAMP.length - 1)))
                return (
                  <div
                    key={h}
                    className="aspect-square rounded-[4px]"
                    style={{ background: RAMP[step] }}
                    onMouseMove={(e) => onTip({ x: e.clientX, y: e.clientY, title: `${DAYS[d]} de ${h}:00 a ${h + 1}:00`, value: `${v} pedidos` })}
                    onMouseLeave={() => onTip(null)}
                  />
                )
              })}
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-end gap-2 text-[11px] text-[var(--brand-muted)]">
          Menos
          {RAMP.map((c) => (
            <span key={c} className="h-3 w-5 rounded-[3px]" style={{ background: c }} />
          ))}
          Más
        </div>
      </div>
    </div>
  )
}

function HBars({ rows, onTip, valueLabel }: { rows: { name: string; count: number }[]; onTip: (t: Tip) => void; valueLabel: string }) {
  const max = Math.max(...rows.map((r) => r.count), 1)
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r) => (
        <li key={r.name} onMouseMove={(e) => onTip({ x: e.clientX, y: e.clientY, title: r.name, value: `${r.count} ${valueLabel}` })} onMouseLeave={() => onTip(null)}>
          <div className="mb-1 flex justify-between gap-3 text-sm">
            <span className="truncate text-[var(--brand-ink)]">{r.name}</span>
            <span className="shrink-0 font-semibold text-[var(--brand-ink)]">{r.count}</span>
          </div>
          <div className="h-2.5 rounded-full bg-[var(--brand-paper)]">
            <div className="h-full rounded-full bg-[#7a1a64]" style={{ width: `${(r.count / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

/** Subir la foto de cada producto (se ve en la tienda desde este navegador) */
function ProductPhotos() {
  const { photos, save, src } = usePhotos()
  const [msg, setMsg] = useState("")

  async function upload(handle: string, title: string, file?: File) {
    if (!file) return
    if (!file.type.startsWith("image/")) return setMsg("Ese archivo no es una foto.")
    try {
      const ok = save(handle, await resizePhoto(file))
      setMsg(ok ? `Foto de «${title}» guardada.` : "No queda lugar en el navegador. Quitá alguna foto y probá de nuevo.")
    } catch {
      setMsg("No pudimos leer esa foto. Probá con JPG o PNG.")
    }
  }

  return (
    <section className="flex flex-col gap-4" aria-label="Fotos de productos">
      <p className="text-sm text-[var(--brand-muted)]">
        Tocá «Subir foto» en cada producto. En la demo la foto queda guardada solo en este navegador; con la tienda en línea la va a ver todo el mundo.
      </p>
      <p className="min-h-[20px] text-sm font-semibold text-[var(--brand-primary)]" aria-live="polite">
        {msg}
      </p>
      <div className="grid grid-cols-2 gap-4 small:grid-cols-4 medium:grid-cols-5">
        {GIFTS.map((g) => (
          <article key={g.handle} className={`${card} flex flex-col gap-3 !p-3`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src(g.handle)} alt={g.title} className="aspect-square w-full rounded-2xl object-cover" />
            <div className="text-sm font-semibold leading-tight text-[var(--brand-ink)]">{g.title}</div>
            <div className="mt-auto flex flex-col gap-2">
              <label className="cursor-pointer rounded-full bg-[var(--brand-primary)] py-2 text-center text-sm font-semibold text-[var(--brand-ivory)]">
                {photos[g.handle] ? "Cambiar foto" : "Subir foto"}
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    void upload(g.handle, g.title, e.target.files?.[0])
                    e.target.value = ""
                  }}
                />
              </label>
              {photos[g.handle] && (
                <button type="button" onClick={() => save(g.handle, null)} className="text-xs text-[var(--brand-muted)] hover:text-[#b3261e]">
                  Quitar foto
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

export default function AdminPanel() {
  const [tab, setTab] = useState<Tab>("resumen")
  const [tip, setTip] = useState<Tip>(null)
  const [base, setBase] = useState<AdminOrder[] | null>(null)
  const [local] = useOrders()
  const [suppliersRaw, setSuppliers] = useSuppliers()
  const suppliers = suppliersRaw ?? DEFAULT_SUPPLIERS
  const [query, setQuery] = useState("")
  const [status, setStatus] = useState("todos")
  const [insights, setInsights] = useState<{ list: string[]; ai: boolean } | null>(null)
  const [thinking, setThinking] = useState(false)
  const [question, setQuestion] = useState("")
  const [chat, setChat] = useState<{ q: string; a: string }[]>([])
  const [form, setForm] = useState<Omit<Supplier, "id" | "createdAt"> | null>(null)

  useEffect(() => setBase(sampleOrders()), [])

  const orders = useMemo<AdminOrder[]>(() => {
    if (!base) return []
    const mine = local.map((o) => ({ ...o, zone: o.destination || "—", fresh: true }))
    return [...mine, ...base].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }, [base, local])
  const s = useMemo(() => (orders.length ? summarize(orders) : null), [orders])
  const aiSummary = useMemo(
    () =>
      s && {
        ventas_30_dias: s.revenue30,
        ventas_30_dias_anteriores: s.revenuePrev30,
        pedidos_30_dias: s.orders30,
        ticket_promedio: Math.round(s.avgTicket),
        clientes: s.customers,
        porcentaje_envio_a_domicilio: pct(s.deliveryShare),
        porcentaje_con_dedicatoria: pct(s.letterShare),
        porcentaje_con_audio: pct(s.audioShare),
        pedidos_por_hora: s.byHour,
        pedidos_por_dia_semana: Object.fromEntries(DAYS.map((d, i) => [d, s.heat[i].reduce((a, b) => a + b, 0)])),
        combos: s.combos.map((c) => ({ combo: c.name, pedidos: c.count, total: c.total })),
        productos: s.products.slice(0, 10),
        proximas_fechas: s.upcoming,
        proveedores: suppliers.map((p) => ({ nombre: p.name, rubro: p.category, activo: p.active })),
      },
    [s, suppliers]
  )

  async function runAnalysis() {
    if (!s) return
    setThinking(true)
    const list = await analyze(aiSummary)
    setInsights(list ? { list, ai: true } : { list: localInsights(s), ai: false })
    setThinking(false)
  }

  async function sendQuestion(e: React.FormEvent) {
    e.preventDefault()
    const q = question.trim()
    if (!q || !s) return
    setQuestion("")
    setChat((c) => [...c, { q, a: "…" }])
    const a = (await ask(q, aiSummary)) ?? "Ahora no pude consultar la IA. Mirá las recomendaciones de arriba, que salen de los mismos números."
    setChat((c) => c.map((m, i) => (i === c.length - 1 ? { q, a } : m)))
  }

  useEffect(() => {
    if (tab === "chispita" && !insights && s && !thinking) void runAnalysis()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, s])

  const filtered = orders.filter(
    (o) =>
      (status === "todos" || o.status === status) &&
      (!query || `${o.code} ${o.customer} ${o.comboName} ${o.zone}`.toLowerCase().includes(query.toLowerCase()))
  )

  const fieldCls = "w-full rounded-xl border border-[var(--brand-line)] bg-white px-3 py-2.5 text-sm outline-none focus:border-[var(--brand-primary)]"

  return (
    <div className="min-h-screen bg-[#f7f1f4]">
      <Tooltip tip={tip} />
      <div className="flex">
        {/* Barra lateral */}
        <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col gap-8 bg-[var(--brand-primary)] p-6 text-[var(--brand-ivory)] small:flex">
          <LocalizedClientLink href="/">
            <BrandLogo height={30} tone="marfil" className="h-[30px] w-auto" />
          </LocalizedClientLink>
          <nav className="flex flex-col gap-1" aria-label="Secciones del panel">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                aria-current={tab === t.id ? "page" : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition ${tab === t.id ? "bg-[rgba(254,194,3,0.16)] text-[var(--brand-accent)]" : "text-[rgba(245,230,210,0.75)] hover:bg-[rgba(245,230,210,0.08)]"}`}
              >
                <span className="w-5 text-center" aria-hidden>
                  {t.icon}
                </span>
                {t.name}
              </button>
            ))}
          </nav>
          <div className="mt-auto rounded-2xl bg-[rgba(245,230,210,0.08)] p-4 text-xs text-[rgba(245,230,210,0.75)]">
            <Chispa size={36} className="mb-2" />
            Datos de ejemplo + los pedidos que hagas en la demo desde este navegador.
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <header className="sticky top-0 z-20 border-b border-[var(--brand-line)] bg-[rgba(247,241,244,0.9)] backdrop-blur">
            <div className="flex items-center justify-between gap-4 px-5 py-4 small:px-8">
              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--brand-muted)]">Panel administrador · demo</div>
                <h1 className="font-serif-xp text-3xl font-semibold text-[var(--brand-ink)]">{TABS.find((t) => t.id === tab)?.name}</h1>
              </div>
              <span className="hidden rounded-full bg-[#fff1bf] px-3 py-1 text-xs font-semibold text-[var(--brand-primary)] xsmall:inline">Últimos 30 días</span>
            </div>
            <div className="no-scrollbar flex gap-2 overflow-x-auto px-5 pb-3 small:hidden">
              {TABS.map((t) => (
                <button key={t.id} type="button" onClick={() => setTab(t.id)} className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${tab === t.id ? "bg-[var(--brand-primary)] text-[var(--brand-ivory)]" : "bg-white ring-1 ring-[var(--brand-line)]"}`}>
                  {t.name}
                </button>
              ))}
            </div>
          </header>

          {!s ? (
            <div className="flex h-[60vh] items-center justify-center">
              <div className="xp-loader" />
            </div>
          ) : (
            <div className="flex flex-col gap-6 p-5 small:p-8">
              {tab === "resumen" && (
                <>
                  <div className="grid grid-cols-2 gap-4 medium:grid-cols-4">
                    <Kpi label="Ventas" value={money(s.revenue30)} delta={s.revenuePrev30 ? s.revenue30 / s.revenuePrev30 - 1 : undefined} />
                    <Kpi label="Pedidos" value={String(s.orders30)} delta={s.ordersPrev30 ? s.orders30 / s.ordersPrev30 - 1 : undefined} />
                    <Kpi label="Ticket promedio" value={money(s.avgTicket)} hint={`${pct(s.deliveryShare)} con envío a domicilio`} />
                    <Kpi label="Clientes" value={String(s.customers)} hint={`${pct(s.letterShare)} con dedicatoria · ${pct(s.audioShare)} con audio`} />
                  </div>
                  <section className={card} aria-label="Ventas por día">
                    <div className="mb-3 flex items-baseline justify-between gap-3">
                      <h2 className="text-lg font-semibold text-[var(--brand-ink)]">Ventas por día</h2>
                      <span className="text-xs text-[var(--brand-muted)]">Hoy en amarillo</span>
                    </div>
                    <DailyBars data={s.byDay} onTip={setTip} />
                  </section>
                  <div className="grid gap-6 medium:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
                    <section className={card} aria-label="Horarios de compra">
                      <div className="mb-1 flex items-baseline justify-between gap-3">
                        <h2 className="text-lg font-semibold text-[var(--brand-ink)]">¿A qué hora compran?</h2>
                        <span className="text-xs text-[var(--brand-muted)]">
                          Pico: {DAYS[s.bestDay]} · {s.peakHour}:00 h
                        </span>
                      </div>
                      <p className="mb-4 text-sm text-[var(--brand-muted)]">Cada cuadradito es una hora; más oscuro, más pedidos.</p>
                      <Heatmap heat={s.heat} onTip={setTip} />
                    </section>
                    <section className={card} aria-label="Combos más pedidos">
                      <h2 className="mb-4 text-lg font-semibold text-[var(--brand-ink)]">Combos más pedidos</h2>
                      <HBars rows={s.combos.slice(0, 7)} onTip={setTip} valueLabel="pedidos" />
                    </section>
                  </div>
                  <section className={`${card} flex flex-col gap-4 small:flex-row small:items-center`}>
                    <Chispa size={56} className="shrink-0" />
                    <p className="flex-1 text-[var(--brand-ink)]">{localInsights(s)[0]}</p>
                    <button type="button" onClick={() => setTab("chispita")} className="brand-btn shrink-0">
                      Ver el análisis de Chispita
                    </button>
                  </section>
                </>
              )}

              {tab === "pedidos" && (
                <section className={card} aria-label="Pedidos">
                  <div className="mb-4 flex flex-col gap-3 small:flex-row">
                    <input className={fieldCls} placeholder="Buscar por código, cliente, combo o zona" value={query} onChange={(e) => setQuery(e.target.value)} />
                    <select className={`${fieldCls} small:w-48`} value={status} onChange={(e) => setStatus(e.target.value)}>
                      <option value="todos">Todos los estados</option>
                      {Object.entries(STATUS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] text-sm">
                      <thead>
                        <tr className="border-b border-[var(--brand-line)] text-left text-xs uppercase tracking-[0.1em] text-[var(--brand-muted)]">
                          <th className="py-3 pr-3 font-semibold">Pedido</th>
                          <th className="py-3 pr-3 font-semibold">Fecha y hora</th>
                          <th className="py-3 pr-3 font-semibold">Cliente</th>
                          <th className="py-3 pr-3 font-semibold">Combo</th>
                          <th className="py-3 pr-3 font-semibold">Entrega</th>
                          <th className="py-3 pr-3 font-semibold">Estado</th>
                          <th className="py-3 text-right font-semibold">Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filtered.slice(0, 60).map((o) => (
                          <tr key={o.code + o.createdAt} className={`border-b border-[var(--brand-line)] last:border-0 ${o.fresh ? "bg-[#fffbea]" : ""}`}>
                            <td className="py-3 pr-3 font-mono text-xs">
                              {o.code}
                              {o.fresh && <span className="ml-2 rounded-full bg-[var(--brand-accent)] px-2 py-0.5 font-sans text-[10px] font-bold text-[var(--brand-primary)]">Recién</span>}
                            </td>
                            <td className="py-3 pr-3 text-[var(--brand-muted)]">{new Date(o.createdAt).toLocaleString("es-AR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</td>
                            <td className="py-3 pr-3">{o.customer}</td>
                            <td className="py-3 pr-3">
                              <div>{o.comboName}</div>
                              <div className="text-xs text-[var(--brand-muted)]">{o.items.map((h) => giftByHandle(h)?.short).join(", ")}</div>
                            </td>
                            <td className="py-3 pr-3">
                              {o.mode === "envio" ? "Todo Envío" : "Retiro"} · {o.zone}
                              <div className="text-xs text-[var(--brand-muted)]">
                                {o.hasLetter ? "Con dedicatoria" : "Sin dedicatoria"}
                                {o.hasAudio ? " · audio" : ""}
                              </div>
                            </td>
                            <td className="py-3 pr-3">
                              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS[o.status].cls}`}>{STATUS[o.status].label}</span>
                            </td>
                            <td className="py-3 text-right font-semibold">{money(o.total)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-3 text-xs text-[var(--brand-muted)]">
                    Mostrando {Math.min(60, filtered.length)} de {filtered.length} pedidos.
                  </p>
                </section>
              )}

              {tab === "clientes" && (
                <section className={card} aria-label="Clientes">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[620px] text-sm">
                      <thead>
                        <tr className="border-b border-[var(--brand-line)] text-left text-xs uppercase tracking-[0.1em] text-[var(--brand-muted)]">
                          <th className="py-3 pr-3 font-semibold">Cliente</th>
                          <th className="py-3 pr-3 font-semibold">Correo</th>
                          <th className="py-3 pr-3 font-semibold">Compras</th>
                          <th className="py-3 pr-3 font-semibold">Última compra</th>
                          <th className="py-3 text-right font-semibold">Gastó en total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {s.customersList.slice(0, 50).map((c) => (
                          <tr key={c.email} className="border-b border-[var(--brand-line)] last:border-0">
                            <td className="py-3 pr-3">
                              <span className="flex items-center gap-3">
                                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--brand-primary-soft)] text-xs font-bold text-[var(--brand-primary)]">{c.name.charAt(0)}</span>
                                {c.name}
                              </span>
                            </td>
                            <td className="py-3 pr-3 text-[var(--brand-muted)]">{c.email}</td>
                            <td className="py-3 pr-3">{c.orders}</td>
                            <td className="py-3 pr-3 text-[var(--brand-muted)]">{new Date(c.last).toLocaleDateString("es-AR")}</td>
                            <td className="py-3 text-right font-semibold">{money(c.total)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {tab === "productos" && <ProductPhotos />}

              {tab === "proveedores" && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm text-[var(--brand-muted)]">Cada proveedor suma su catálogo de regalos. Los inactivos no aparecen en la tienda.</p>
                    <button type="button" onClick={() => setForm({ name: "", category: "", contact: "", phone: "", products: 0, terms: "Contado", notes: "", active: true })} className="brand-btn">
                      + Agregar proveedor
                    </button>
                  </div>
                  {form && (
                    <form
                      className={`${card} xp-fade grid gap-3 small:grid-cols-3`}
                      onSubmit={(e) => {
                        e.preventDefault()
                        if (!form.name.trim()) return
                        setSuppliers([{ ...form, id: newId(), createdAt: new Date().toISOString().slice(0, 10) }, ...suppliers])
                        setForm(null)
                      }}
                    >
                      <h2 className="text-lg font-semibold small:col-span-3">Nuevo proveedor</h2>
                      {(
                        [
                          ["name", "Nombre", "Ej.: Flores del Sol"],
                          ["category", "Catálogo o rubro", "Ej.: Flores y plantas"],
                          ["contact", "Contacto", "Nombre y apellido"],
                          ["phone", "Teléfono", "264 …"],
                          ["terms", "Forma de pago", "Contado, 15 días…"],
                        ] as const
                      ).map(([k, l, p]) => (
                        <label key={k} className="flex flex-col gap-1 text-xs font-semibold text-[var(--brand-muted)]">
                          {l}
                          <input className={fieldCls} placeholder={p} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} required={k === "name"} />
                        </label>
                      ))}
                      <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--brand-muted)]">
                        Productos en catálogo
                        <input className={fieldCls} type="number" min={0} value={form.products} onChange={(e) => setForm({ ...form, products: Number(e.target.value) })} />
                      </label>
                      <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--brand-muted)] small:col-span-3">
                        Notas
                        <input className={fieldCls} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                      </label>
                      <div className="flex gap-3 small:col-span-3">
                        <button type="submit" className="brand-btn">
                          Guardar
                        </button>
                        <button type="button" onClick={() => setForm(null)} className="brand-btn-ghost">
                          Cancelar
                        </button>
                      </div>
                    </form>
                  )}
                  <div className="grid gap-4 small:grid-cols-2 medium:grid-cols-3">
                    {suppliers.map((p) => (
                      <article key={p.id} className={`${card} flex flex-col gap-3 ${p.active ? "" : "opacity-60"}`}>
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3 className="text-lg font-semibold text-[var(--brand-ink)]">{p.name}</h3>
                            <div className="text-sm text-[var(--brand-primary)]">{p.category}</div>
                          </div>
                          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${p.active ? "bg-[#e9f6ee] text-[#1e6b45]" : "bg-[#f1f1f1] text-[#555]"}`}>{p.active ? "Activo" : "Pausado"}</span>
                        </div>
                        <dl className="grid grid-cols-2 gap-2 text-sm">
                          <div>
                            <dt className="text-xs text-[var(--brand-muted)]">Contacto</dt>
                            <dd>{p.contact || "—"}</dd>
                          </div>
                          <div>
                            <dt className="text-xs text-[var(--brand-muted)]">Teléfono</dt>
                            <dd>{p.phone || "—"}</dd>
                          </div>
                          <div>
                            <dt className="text-xs text-[var(--brand-muted)]">Productos</dt>
                            <dd>{p.products}</dd>
                          </div>
                          <div>
                            <dt className="text-xs text-[var(--brand-muted)]">Pago</dt>
                            <dd>{p.terms}</dd>
                          </div>
                        </dl>
                        {p.notes && <p className="text-sm text-[var(--brand-muted)]">{p.notes}</p>}
                        <div className="mt-auto flex gap-4 pt-1 text-sm font-semibold">
                          <button type="button" onClick={() => setSuppliers(suppliers.map((x) => (x.id === p.id ? { ...x, active: !x.active } : x)))} className="text-[var(--brand-primary)] hover:underline">
                            {p.active ? "Pausar" : "Activar"}
                          </button>
                          <button type="button" onClick={() => setSuppliers(suppliers.filter((x) => x.id !== p.id))} className="text-[var(--brand-muted)] hover:text-[#b3261e]">
                            Quitar
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                </>
              )}

              {tab === "chispita" && (
                <>
                  <section className="brand-plum relative overflow-hidden rounded-[28px] p-6 small:p-8">
                    <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-[rgba(254,194,3,0.2)] blur-3xl" />
                    <div className="relative flex flex-col gap-5">
                      <div className="flex items-center gap-4">
                        <Chispa size={64} className="xp-float" />
                        <div>
                          <h2 className="font-serif-xp text-3xl font-semibold text-[var(--brand-ivory)]">Lo que veo en tus ventas</h2>
                          <p className="text-sm text-[rgba(245,230,210,0.7)]">
                            {thinking ? "Analizando los últimos 30 días…" : insights?.ai ? "Análisis hecho con IA (DeepSeek) sobre tus números." : "Análisis calculado con tus números (la IA no respondió ahora)."}
                          </p>
                        </div>
                      </div>
                      {thinking && !insights ? (
                        <div className="xp-loader" />
                      ) : (
                        <ol className="grid gap-3 small:grid-cols-2">
                          {insights?.list.map((t, i) => (
                            <li key={i} className="xp-rise flex gap-3 rounded-2xl bg-[rgba(245,230,210,0.08)] p-4 text-[var(--brand-ivory)]" style={{ animationDelay: `${i * 80}ms` }}>
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--brand-accent)] text-sm font-bold text-[var(--brand-primary)]">{i + 1}</span>
                              <span className="text-[15px] leading-relaxed">{t}</span>
                            </li>
                          ))}
                        </ol>
                      )}
                      <button type="button" onClick={runAnalysis} disabled={thinking} className="brand-btn-accent w-fit disabled:opacity-50">
                        {thinking ? "Pensando…" : "Volver a analizar"}
                      </button>
                    </div>
                  </section>
                  <div className="grid gap-6 medium:grid-cols-2">
                    <section className={card} aria-label="Preguntale a Chispita">
                      <h2 className="mb-1 text-lg font-semibold">Preguntale a Chispita</h2>
                      <p className="mb-4 text-sm text-[var(--brand-muted)]">Por ejemplo: «¿Qué combo conviene empujar para el Día de la Madre?»</p>
                      <div className="mb-4 flex max-h-[320px] flex-col gap-3 overflow-y-auto">
                        {chat.map((m, i) => (
                          <div key={i} className="flex flex-col gap-2">
                            <div className="self-end rounded-2xl rounded-br-sm bg-[var(--brand-primary)] px-4 py-2 text-sm text-[var(--brand-ivory)]">{m.q}</div>
                            <div className="flex items-start gap-2">
                              <Chispa size={28} className="shrink-0" />
                              <div className="rounded-2xl rounded-tl-sm bg-[var(--brand-paper)] px-4 py-2 text-sm text-[var(--brand-ink)]">{m.a}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                      <form onSubmit={sendQuestion} className="flex gap-2">
                        <input className={fieldCls} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Escribí tu pregunta" maxLength={300} />
                        <button type="submit" className="brand-btn shrink-0">
                          Preguntar
                        </button>
                      </form>
                    </section>
                    <section className={card} aria-label="Productos más vendidos">
                      <h2 className="mb-4 text-lg font-semibold">Productos que más salen</h2>
                      <HBars rows={s.products.slice(0, 8)} onTip={setTip} valueLabel="unidades" />
                      <div className="mt-5 rounded-2xl bg-[var(--brand-paper)] p-4 text-sm">
                        <div className="mb-1 font-semibold text-[var(--brand-ink)]">Fechas que vienen</div>
                        {s.upcoming.map((u) => (
                          <div key={u.label} className="flex justify-between text-[var(--brand-muted)]">
                            <span>{u.label}</span>
                            <span>en {u.days} días</span>
                          </div>
                        ))}
                      </div>
                    </section>
                  </div>
                </>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
