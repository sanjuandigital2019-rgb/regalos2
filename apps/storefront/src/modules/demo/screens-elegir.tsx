"use client"

import { useMemo, useState } from "react"

import Logo from "@modules/common/components/logo"
import {
  BOX_SIZES,
  BoxCode,
  boxBySize,
  FREE_SHIPPING_FROM,
  money,
  nearestPoint,
  PRODUCTS,
  productByHandle,
  SAN_JUAN_CENTER,
} from "./data"
import { useDemo } from "./state"
import { Btn, ChispaSays, Chip, ItemLine, ProductThumb, Progress, Row, Screen } from "./ui"

const MIN_SINGLE = 10000

/** Agrega un producto a la caja; si no entra, pasa a la caja que alcance. */
function useAddToBox() {
  const { s, set } = useDemo()
  return (handle: string) => {
    const p = productByHandle(handle)
    if (!p) return
    if (p.kind === "extra") {
      set({ extras: s.extras.includes(handle) ? s.extras.filter((h) => h !== handle) : [...s.extras, handle] })
      return
    }
    if (s.items.includes(handle)) {
      set({ items: s.items.filter((h) => h !== handle) })
      return
    }
    const items = [...s.items, handle]
    const used = items.reduce((sum, h) => sum + (productByHandle(h)?.size ?? 1), 0)
    const fits = BOX_SIZES.find((b) => b.capacity >= used)
    if (!fits) return
    const current = boxBySize(s.box)
    set({ items, box: current.capacity >= used ? s.box : fits.code })
  }
}

/* ---------------------------------- Entrar ---------------------------------- */

export function WelcomeScreen() {
  const { next } = useDemo()
  return (
    <Screen>
      <div className="brand-plum -m-4 small:-m-6 mb-0 rounded-b-[24px] px-6 py-10 small:px-10">
        <div className="grid items-center gap-6 small:grid-cols-[1fr_auto]">
          <div className="flex flex-col gap-4">
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--brand-accent)]">Regalos con inteligencia</span>
            <h3 className="font-display text-4xl leading-tight text-[var(--brand-ivory)]">
              Regalar bien, <span className="text-[var(--brand-accent)]">sin complicaciones</span>.
            </h3>
            <p className="max-w-sm text-sm text-[rgba(245,230,210,0.8)]">
              Elegís, armás la caja, escribís el mensaje y lo llevamos con Todo Envío a la puerta, o lo pasás a buscar.
            </p>
          </div>
          <Logo size={120} tone="marfil" className="hidden small:block" />
        </div>
      </div>
      <div className="mt-6 flex flex-col gap-4">
        <ChispaSays size={64}>
          ¡Hola! Soy <b>Chispa</b>. Te ayudo a encontrar el regalo justo. Podés ir rápido, que te haga unas preguntas o
          explorar todo el catálogo. Si no me necesitás, me minimizás.
        </ChispaSays>
        <div className="flex justify-end">
          <Btn kind="accent" onClick={next}>
            Empezar
          </Btn>
        </div>
      </div>
    </Screen>
  )
}

/* ---------------------------------- Buscar ---------------------------------- */

const CAMINOS = [
  { id: "ya", title: "Necesito un regalo ya", text: "Lo que hay en stock ahora, por presupuesto.", tone: "bg-[var(--brand-primary)] text-[var(--brand-ivory)]" },
  { id: "ayuda", title: "Soy nuevo y quiero ayuda", text: "Unas preguntas y te sugerimos.", tone: "bg-[var(--brand-stone)] text-ui-fg-base" },
  { id: "explorar", title: "Quiero explorar", text: "Todo el catálogo con filtros.", tone: "bg-[#fff1bf] text-ui-fg-base" },
] as const

export function CaminosScreen({ highlight = "explorar" }: { highlight?: "ya" | "ayuda" | "explorar" }) {
  const { set, next } = useDemo()
  return (
    <Screen title="¿Cómo querés encontrar tu regalo?">
      <div className="grid gap-3 small:grid-cols-3">
        {CAMINOS.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => {
              set({ camino: c.id })
              next()
            }}
            className={`group flex min-h-[150px] flex-col justify-between rounded-2xl p-5 text-left transition hover:-translate-y-0.5 ${c.tone} ${
              c.id === highlight ? "ring-4 ring-[var(--brand-accent)]" : ""
            }`}
          >
            <span className="font-display text-xl leading-tight">{c.title}</span>
            <span className="text-sm opacity-80">{c.text}</span>
          </button>
        ))}
      </div>
      <p className="mt-4 text-xs text-ui-fg-muted">Los tres caminos usan el mismo catálogo y terminan en la misma compra.</p>
    </Screen>
  )
}

/* ---------------------------------- Elegir: catálogo ---------------------------------- */

const FILTERS = {
  Ocasión: ["Cumpleaños", "Aniversario", "Agradecer"],
  Para: ["Mamá", "Pareja", "Amigos"],
  Gusto: ["Dulce", "Bienestar", "Plantas", "Café", "Vinos"],
}
const FILTER_TAG: Record<string, string> = {
  Cumpleaños: "cumpleanos",
  Aniversario: "aniversario",
  Agradecer: "agradecer",
  Mamá: "mama",
  Pareja: "pareja",
  Amigos: "amigos",
  Dulce: "dulce",
  Bienestar: "bienestar",
  Plantas: "plantas",
  Café: "cafe",
  Vinos: "vinos",
}

export function CatalogScreen() {
  const { s, totals } = useDemo()
  const add = useAddToBox()
  const [active, setActive] = useState<string[]>([])
  const [onlyStock, setOnlyStock] = useState(true)

  const list = useMemo(
    () =>
      PRODUCTS.filter((p) => p.kind === "product")
        .filter((p) => active.every((f) => p.tags.includes(FILTER_TAG[f])))
        .filter((p) => !onlyStock || p.stock.centro + p.stock.norte + p.stock.sur > 0),
    [active, onlyStock]
  )

  return (
    <Screen title="Catálogo">
      <div className="mb-4 flex flex-col gap-2">
        {Object.entries(FILTERS).map(([group, options]) => (
          <div key={group} className="flex flex-wrap items-center gap-2">
            <span className="w-16 text-xs font-semibold uppercase tracking-wide text-ui-fg-muted">{group}</span>
            {options.map((o) => (
              <Chip key={o} active={active.includes(o)} onClick={() => setActive((a) => (a.includes(o) ? a.filter((x) => x !== o) : [...a, o]))}>
                {o}
              </Chip>
            ))}
          </div>
        ))}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={onlyStock} onChange={(e) => setOnlyStock(e.target.checked)} className="accent-[var(--brand-primary)]" />
          Solo con stock ahora
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3 small:grid-cols-3">
        {list.map((p) => {
          const inBox = s.items.includes(p.handle)
          return (
            <div key={p.handle} className={`flex flex-col gap-2 rounded-2xl border bg-white p-3 transition ${inBox ? "border-[var(--brand-accent)] ring-2 ring-[var(--brand-accent)]" : "border-ui-border-base"}`}>
              <ProductThumb handle={p.handle} size={120} />
              <span className="text-sm font-medium leading-tight">{p.title}</span>
              <span className="text-sm">{money(p.price)}</span>
              {p.price < MIN_SINGLE && <span className="text-[11px] text-ui-fg-muted">Va dentro de una caja</span>}
              <Btn kind={inBox ? "ghost" : "primary"} onClick={() => add(p.handle)} className="!px-3 !py-1.5 text-xs">
                {inBox ? "Quitar" : "Sumar a la caja"}
              </Btn>
            </div>
          )
        })}
        {!list.length && <p className="col-span-full text-sm text-ui-fg-subtle">Ningún producto cumple todos los filtros. Probá sacar alguno.</p>}
      </div>
      <div className="mt-4 rounded-xl bg-[var(--brand-stone)] px-4 py-3 text-sm">
        En tu caja: <b>{s.items.length}</b> productos · {money(totals.subtotal)}
      </div>
    </Screen>
  )
}

/* ---------------------------------- Camino A: regalo ya ---------------------------------- */

export function RegaloYaScreen() {
  const { s, totals } = useDemo()
  const add = useAddToBox()
  const [budget, setBudget] = useState(15000)
  const point = nearestPoint(SAN_JUAN_CENTER)
  const list = PRODUCTS.filter((p) => p.kind === "product" && p.stock[point.id] > 0 && p.price <= budget).sort((a, b) => a.price - b.price)

  return (
    <Screen title="Necesito un regalo ya">
      <div className="mb-4 rounded-2xl bg-[var(--brand-stone)] p-4">
        <div className="flex items-center justify-between text-sm">
          <span>Presupuesto máximo por producto</span>
          <b>{money(budget)}</b>
        </div>
        <input
          type="range"
          min={4000}
          max={15000}
          step={500}
          value={budget}
          onChange={(e) => setBudget(Number(e.target.value))}
          className="mt-2 w-full accent-[var(--brand-primary)]"
        />
        <p className="mt-1 text-xs text-ui-fg-subtle">
          Solo lo que hay ahora en el <b>{point.name}</b>, ordenado por precio. Se arma hoy.
        </p>
      </div>
      <div className="flex flex-col divide-y divide-ui-border-base">
        {list.map((p) => {
          const inBox = s.items.includes(p.handle)
          return (
            <div key={p.handle} className="flex items-center gap-3 py-2.5">
              <ProductThumb handle={p.handle} />
              <div className="flex-1">
                <div className="text-sm font-medium">{p.title}</div>
                <div className="text-xs text-ui-fg-subtle">
                  {money(p.price)} · quedan {p.stock[point.id]}
                </div>
              </div>
              <Btn kind={inBox ? "ghost" : "primary"} onClick={() => add(p.handle)} className="!px-3 !py-1.5 text-xs">
                {inBox ? "Quitar" : "Elegir"}
              </Btn>
            </div>
          )
        })}
      </div>
      <div className="mt-4 rounded-xl bg-[var(--brand-primary-soft)] px-4 py-3 text-sm">
        Va en una <b>caja {boxBySize(s.box).name.toLowerCase()}</b> con tarjeta y QR · {money(totals.subtotal)}
      </div>
    </Screen>
  )
}

/* ---------------------------------- Camino B: quiero ayuda ---------------------------------- */

const QUESTIONS = [
  { key: "para", q: "¿Para quién es?", options: ["Mamá", "Pareja", "Amigo/a", "Alguien del trabajo"] },
  { key: "ocasion", q: "¿Qué ocasión es?", options: ["Cumpleaños", "Aniversario", "Agradecer", "Porque sí"] },
  { key: "gusto", q: "¿Qué le gusta?", options: ["Dulce", "Bienestar", "Plantas", "Café", "Vinos", "No sé"] },
  { key: "presupuesto", q: "¿Cuánto querés gastar?", options: ["Hasta $15.000", "Hasta $25.000", "Hasta $40.000"] },
] as const

const SUGGEST: Record<string, { handle: string; reason: string }[]> = {
  default: [
    { handle: "vela-aromatica-vainilla", reason: "Para un momento de calma: aroma suave y cálido." },
    { handle: "suculenta-maceta", reason: "Una planta que dura y no da trabajo." },
    { handle: "alfajores-artesanales", reason: "Algo dulce para compartir el día." },
  ],
  Vinos: [
    { handle: "vino-malbec-reserva", reason: "Un Malbec sanjuanino para brindar." },
    { handle: "chocolate-premium", reason: "El chocolate amargo acompaña bien al vino." },
    { handle: "vela-aromatica-vainilla", reason: "Para armar una noche especial." },
  ],
  Café: [
    { handle: "taza-ceramica", reason: "Su taza para el café de cada mañana." },
    { handle: "alfajores-artesanales", reason: "Para acompañar el café." },
    { handle: "chocolate-premium", reason: "Un gusto para la tarde." },
  ],
}

export function AsistenteScreen() {
  const { set, next } = useDemo()
  const [answers, setAnswers] = useState<Record<string, string>>({ para: "Mamá", ocasion: "Cumpleaños", gusto: "Bienestar", presupuesto: "Hasta $25.000" })
  const [show, setShow] = useState(false)
  const picks = SUGGEST[answers.gusto] ?? SUGGEST.default

  return (
    <Screen title="Te ayudo a elegir">
      {!show ? (
        <div className="flex flex-col gap-4">
          <ChispaSays>Contame un poco y te sugiero. Si algo no lo sabés, lo salteás.</ChispaSays>
          {QUESTIONS.map((q) => (
            <div key={q.key}>
              <div className="mb-2 text-sm font-semibold">{q.q}</div>
              <div className="flex flex-wrap gap-2">
                {q.options.map((o) => (
                  <Chip key={o} active={answers[q.key] === o} onClick={() => setAnswers((a) => ({ ...a, [q.key]: o }))}>
                    {o}
                  </Chip>
                ))}
              </div>
            </div>
          ))}
          <div className="flex justify-end">
            <Btn kind="accent" onClick={() => setShow(true)}>
              Ver sugerencias
            </Btn>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <ChispaSays>
            Para tu {answers.para.toLowerCase()}, {answers.ocasion.toLowerCase()}, te sugiero estos tres. Van juntos en una caja mediana.
          </ChispaSays>
          <div className="grid gap-3 small:grid-cols-3">
            {picks.map((p) => {
              const prod = productByHandle(p.handle)!
              return (
                <div key={p.handle} className="flex flex-col gap-2 rounded-2xl border border-ui-border-base bg-white p-3">
                  <ProductThumb handle={p.handle} size={96} />
                  <span className="text-sm font-medium">{prod.title}</span>
                  <span className="text-xs text-ui-fg-subtle">{p.reason}</span>
                  <span className="text-sm">{money(prod.price)}</span>
                </div>
              )
            })}
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            <Btn kind="ghost" onClick={() => setShow(false)}>
              Cambiar respuestas
            </Btn>
            <Btn
              kind="accent"
              onClick={() => {
                const handles = picks.map((p) => p.handle)
                const used = handles.reduce((sum, h) => sum + (productByHandle(h)?.size ?? 1), 0)
                const box = (BOX_SIZES.find((b) => b.capacity >= used)?.code ?? "L") as BoxCode
                set({ items: handles, box })
                next()
              }}
            >
              Armar la caja con estos
            </Btn>
          </div>
        </div>
      )}
    </Screen>
  )
}

/* ---------------------------------- Armar la caja ---------------------------------- */

export function BoxScreen() {
  const { s, set, totals } = useDemo()
  const add = useAddToBox()
  const [over, setOver] = useState(false)
  const pct = Math.round((totals.capacityUsed / totals.capacity) * 100)

  return (
    <Screen title="Armá tu caja">
      <div className="mb-4 grid grid-cols-3 gap-2">
        {BOX_SIZES.map((b) => {
          const fits = b.capacity >= totals.capacityUsed
          return (
            <button
              key={b.code}
              type="button"
              disabled={!fits}
              onClick={() => set({ box: b.code })}
              className={`rounded-2xl border p-3 text-left text-sm transition disabled:opacity-40 ${
                s.box === b.code ? "border-[var(--brand-primary)] bg-[var(--brand-primary-soft)]" : "border-ui-border-base bg-white"
              }`}
            >
              <div className="font-semibold">{b.name}</div>
              <div className="text-xs text-ui-fg-subtle">Hasta {b.capacity} lugares</div>
              <div className="mt-1">{money(b.price)}</div>
            </button>
          )
        })}
      </div>
      <div className="grid gap-4 small:grid-cols-[1.2fr_1fr]">
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setOver(true)
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault()
            setOver(false)
            const h = e.dataTransfer.getData("text/plain")
            if (h && !s.items.includes(h)) add(h)
          }}
          className={`flex flex-col gap-3 rounded-[24px] p-4 transition ${over ? "bg-[#fff1bf]" : "bg-[var(--brand-primary)]"}`}
        >
          <div className="flex items-center justify-between text-sm text-[var(--brand-ivory)]">
            <span className={over ? "text-ui-fg-base" : ""}>Caja {boxBySize(s.box).name.toLowerCase()}</span>
            <span className={`font-semibold ${over ? "text-ui-fg-base" : "text-[var(--brand-accent)]"}`}>{pct}%</span>
          </div>
          <Progress value={pct} />
          <div className="grid min-h-[150px] grid-cols-3 gap-2 rounded-2xl border-2 border-dashed border-[rgba(245,230,210,0.35)] p-2">
            {s.items.map((h) => (
              <button key={h} type="button" onClick={() => add(h)} title="Sacar de la caja" className="flex flex-col items-center gap-1 rounded-xl bg-[var(--brand-paper)] p-2 text-center">
                <ProductThumb handle={h} size={52} />
                <span className="text-[10px] leading-tight">{productByHandle(h)?.title}</span>
              </button>
            ))}
            {!s.items.length && <span className="col-span-3 self-center text-center text-sm text-[rgba(245,230,210,0.7)]">Arrastrá productos acá</span>}
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-ui-fg-muted">Arrastrá o tocá para sumar</span>
          <div className="grid grid-cols-2 gap-2">
            {PRODUCTS.map((p) => {
              const chosen = p.kind === "extra" ? s.extras.includes(p.handle) : s.items.includes(p.handle)
              return (
                <button
                  key={p.handle}
                  type="button"
                  draggable={p.kind === "product"}
                  onDragStart={(e) => e.dataTransfer.setData("text/plain", p.handle)}
                  onClick={() => add(p.handle)}
                  className={`flex items-center gap-2 rounded-xl border bg-white p-2 text-left transition ${chosen ? "border-[var(--brand-accent)] ring-2 ring-[var(--brand-accent)]" : "border-ui-border-base"}`}
                >
                  <ProductThumb handle={p.handle} size={36} />
                  <span className="flex flex-col">
                    <span className="text-[11px] leading-tight">{p.title}</span>
                    <span className="text-[10px] text-ui-fg-muted">
                      {p.kind === "extra" ? "Extra" : `Stock ${p.stock.centro + p.stock.norte + p.stock.sur}`}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between rounded-xl bg-[var(--brand-stone)] px-4 py-3 text-sm">
        <span>Precio de la caja armada</span>
        <b>{money(totals.subtotal)}</b>
      </div>
    </Screen>
  )
}

/* ---------------------------------- Carrito y envío gratis ---------------------------------- */

export function CartScreen() {
  const { s, set, totals } = useDemo()
  const add = useAddToBox()
  const pct = (totals.subtotal / FREE_SHIPPING_FROM) * 100
  const suggestion = PRODUCTS.filter((p) => p.kind === "product" && !s.items.includes(p.handle) && p.price >= totals.missingForFree).sort(
    (a, b) => a.price - b.price
  )[0]

  return (
    <Screen title="Tu carrito">
      <div className="rounded-2xl border border-ui-border-base bg-white p-4">
        <div className="mb-2 text-sm font-semibold">Caja {boxBySize(s.box).name.toLowerCase()} · {money(totals.box)}</div>
        {s.items.map((h) => (
          <ItemLine key={h} handle={h} />
        ))}
        {s.extras.map((h) => (
          <ItemLine key={h} handle={h} />
        ))}
        <div className="mt-2 border-t border-ui-border-base pt-2">
          <Row label="Subtotal" value={money(totals.subtotal)} strong />
          <Row label="Envío" value={s.mode === "retiro" ? "Sin costo (retirás vos)" : totals.freeShipping ? "Gratis" : "Se calcula con la dirección"} />
        </div>
      </div>

      {s.mode === "envio" && (
        <div className="mt-4 flex flex-col gap-3 rounded-2xl bg-[var(--brand-stone)] p-4">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold">Envío gratis en San Juan</span>
            <span>{totals.freeShipping ? "¡Lo lograste!" : `Te faltan ${money(totals.missingForFree)}`}</span>
          </div>
          <Progress value={pct} />
          {!totals.freeShipping && suggestion && (
            <ChispaSays size={40}>
              Si sumás <b>{suggestion.title}</b> ({money(suggestion.price)}) el envío te sale gratis. Si no, no pasa nada: el envío normal lo ves antes de pagar.
              <div className="mt-2">
                <button type="button" onClick={() => add(suggestion.handle)} className="rounded-full bg-[var(--brand-accent)] px-3 py-1 text-xs font-semibold text-[var(--brand-primary)]">
                  Sumar {suggestion.title}
                </button>
              </div>
            </ChispaSays>
          )}
          {totals.freeShipping && <ChispaSays size={40}>¡Listo! Tu envío por Todo Envío es gratis.</ChispaSays>}
          <p className="text-[11px] text-ui-fg-muted">Monto mínimo de ejemplo ({money(FREE_SHIPPING_FROM)}): lo define RegalarIA.</p>
        </div>
      )}
      {s.mode === "retiro" && (
        <div className="mt-4">
          <ChispaSays size={40}>Elegiste retirarlo: no pagás envío. En un momento elegís el punto en el mapa.</ChispaSays>
        </div>
      )}
      <div className="mt-4 flex justify-end">
        <Btn kind="ghost" onClick={() => set({ mode: s.mode === "envio" ? "retiro" : "envio" })}>
          {s.mode === "envio" ? "Prefiero retirarlo" : "Prefiero que me lo envíen"}
        </Btn>
      </div>
    </Screen>
  )
}
