"use client"

import { useRef, useState } from "react"

import BoxStage, { BoxStageHandle } from "./box3d/box-stage"
import { BOXES, BoxCode, boxByCode, FINISHES, giftByHandle, money, recommendBox } from "./catalog"
import DateForm from "./date-form"
import { useSound } from "./sound"
import { useXp } from "./state"
import { ChispitaSays, GiftThumb, GoldButton, Swatch } from "./ui"

const FILLINGS = [
  { id: "marfil", name: "Marfil", color: "#f3e7d3" },
  { id: "ciruela", name: "Ciruela", color: "#7a1a64" },
]

type Phase = "config" | "auto" | "manual" | "closing" | "done"

/** Lugares donde van los regalos, repartidos para que la caja quede pareja */
function autoSlots(box: BoxCode, n: number): number[] {
  const m = boxByCode(box).slots
  if (m === 5) {
    if (n <= 3) return [[1], [0, 2], [0, 1, 2]][n - 1] ?? []
    return [0, 1, 2, 3, 4].slice(0, n)
  }
  return Array.from({ length: n }, (_, i) => Math.round(((i + 0.5) * m) / n - 0.5))
}

export default function StepCaja() {
  const { s, set, totals, combo, addToCart } = useXp()
  const sound = useSound()
  const stageRef = useRef<BoxStageHandle>(null)
  const [phase, setPhase] = useState<Phase>(s.arranged ? "done" : "config")
  const [placed, setPlaced] = useState<Record<number, string>>({})
  const [picked, setPicked] = useState<string | null>(null)
  const busy = useRef(false)
  const recommended = recommendBox(s.items)
  const box = boxByCode(s.box)
  const pending = s.items.filter((h) => !Object.values(placed).includes(h))

  const stage = () => stageRef.current?.stage() ?? null
  const [dates, setDates] = useState(false)
  const [saved, setSaved] = useState(false)
  const hasLetter = !!(s.letter.text.trim() || s.letter.audioUrl)

  const freeSlots = (p: Record<number, string>) =>
    Array.from({ length: box.slots }, (_, i) => i).filter((i) => !(i in p))

  async function finish() {
    const st = stage()
    if (!st) return
    setPhase("closing")
    if (hasLetter) await st.insertLetter()
    else await st.leave()
    await st.close()
    await st.tie()
    sound.play("success")
    set({ arranged: true })
    setPhase("done")
  }

  async function startAuto(from: Record<number, string> = {}) {
    const st = stage()
    if (!st || busy.current) return
    busy.current = true
    setPhase("auto")
    st.showSlots([])
    if (!Object.keys(from).length) {
      await st.untie()
      await st.open()
      await st.layTable(s.items, hasLetter ? s.letter.to : null)
    }
    const left = s.items.filter((h) => !Object.values(from).includes(h))
    const taken = new Set(Object.keys(from).map(Number))
    const order = autoSlots(s.box, s.items.length).filter((i) => !taken.has(i))
    const free = freeSlots(from)
    let current = { ...from }
    for (let i = 0; i < left.length; i++) {
      const slot = order[i] ?? free.find((f) => !(f in current))!
      await st.place(left[i], slot)
      current = { ...current, [slot]: left[i] }
      setPlaced(current)
    }
    busy.current = false
    await finish()
  }

  async function startManual() {
    const st = stage()
    if (!st || busy.current) return
    busy.current = true
    setPhase("manual")
    await st.untie()
    await st.open()
    await st.layTable(s.items, hasLetter ? s.letter.to : null)
    busy.current = false
    setPicked(s.items[0] ?? null)
    st.showSlots(freeSlots({}))
  }

  async function onSlot(slot: number) {
    const st = stage()
    if (!st || phase !== "manual" || busy.current || !picked || slot in placed) return
    busy.current = true
    st.showSlots([])
    const item = picked
    setPicked(null)
    await st.place(item, slot)
    const p = { ...placed, [slot]: item }
    setPlaced(p)
    const rest = s.items.filter((h) => !Object.values(p).includes(h))
    if (!rest.length) await st.leave()
    busy.current = false
    if (rest.length) {
      setPicked(rest[0])
      st.showSlots(freeSlots(p))
    }
  }

  async function again() {
    const st = stage()
    if (!st || busy.current) return
    await st.reset(true)
    setPlaced({})
    setPicked(null)
    set({ arranged: false })
    setPhase("config")
  }

  const chispa = {
    config: `${combo ? `Para «${combo.name}»` : "Para lo que elegiste"} te recomiendo la caja ${boxByCode(recommended).name.toLowerCase()}: entra todo justo y queda prolija. Elegí el color y el papel de adentro. ¿La ordenás vos o la ordeno yo?`,
    auto: hasLetter ? "Mirá: tomo cada regalo, lo acomodo, y al final guardo tu carta arriba de todo." : "Mirá: tomo cada regalo y lo acomodo en su lugar, con mucho cuidado.",
    manual: picked
      ? `Ahora tocá en la caja el lugar dorado donde querés poner: ${giftByHandle(picked)?.short}.`
      : pending.length
        ? "Elegí abajo el próximo regalo."
        : "¡Todo en su lugar! Cerremos la caja.",
    closing: hasLetter ? "Ahora la carta, y cierro la tapa…" : "Cierro la tapa…",
    done: "¡Quedó hermosa! Antes de seguir: ¿querés que anote tus fechas importantes? Te aviso unos días antes y no se te pasa ningún cumpleaños.",
  }[phase]

  const configLocked = phase !== "config"

  return (
    <div className="grid gap-6 pb-10 small:grid-cols-[minmax(0,1fr)_380px] small:items-start">
      <div className="flex flex-col gap-4">
        <div className="relative overflow-hidden rounded-[32px] bg-[radial-gradient(80%_70%_at_50%_35%,rgba(254,194,3,0.14),transparent_70%)] ring-1 ring-[rgba(245,230,210,0.1)]">
          <BoxStage
            ref={stageRef}
            className="h-[380px] w-full xsmall:h-[460px] small:h-[560px]"
            config={{ box: s.box, finish: s.finish, ribbon: s.ribbon, filling: s.filling }}
            tied
            onSlotClick={onSlot}
          />
          <div className="pointer-events-none absolute left-4 top-4 rounded-full bg-[rgba(42,3,34,0.6)] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[rgba(245,230,210,0.8)]">
            Caja {box.name.toLowerCase()} · {FINISHES.find((f) => f.id === s.finish)?.name}
          </div>
          {phase === "config" && (
            <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-[rgba(42,3,34,0.6)] px-3 py-1.5 text-[11px] text-[rgba(245,230,210,0.75)]">
              Arrastrá para girarla
            </div>
          )}
        </div>

        {phase === "manual" && (
          <div className="xp-fade flex flex-col gap-3 rounded-[24px] xp-glass p-4">
            <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[rgba(245,230,210,0.6)]">Tus regalos</div>
            <div className="flex flex-wrap gap-3">
              {s.items.map((h) => {
                const done = Object.values(placed).includes(h)
                const on = picked === h
                return (
                  <button
                    key={h}
                    type="button"
                    disabled={done || busy.current}
                    onClick={() => {
                      sound.play("tap")
                      setPicked(h)
                      stage()?.showSlots(freeSlots(placed))
                    }}
                    className={`flex items-center gap-2 rounded-2xl p-2 pr-4 text-left text-sm font-semibold transition disabled:opacity-35 ${on ? "bg-[rgba(254,194,3,0.16)] ring-2 ring-[var(--brand-accent)]" : "bg-[rgba(245,230,210,0.06)] ring-1 ring-[rgba(245,230,210,0.14)]"}`}
                  >
                    <GiftThumb handle={h} size={44} />
                    {giftByHandle(h)?.short}
                    {done && " ✓"}
                  </button>
                )
              })}
            </div>
            {!pending.length ? (
              <GoldButton onClick={finish}>{hasLetter ? "Meter la carta y cerrar la caja" : "Cerrar la caja"}</GoldButton>
            ) : (
              <button type="button" onClick={() => startAuto(placed)} className="self-start text-sm font-semibold text-[var(--brand-accent)] hover:underline">
                Mejor ordenala vos, Chispita →
              </button>
            )}
          </div>
        )}
      </div>

      <aside className="flex flex-col gap-5">
        <ChispitaSays text={chispa} />

        <div className={`flex flex-col gap-5 rounded-[28px] xp-glass p-5 transition ${configLocked ? "opacity-60" : ""}`} aria-disabled={configLocked}>
          <fieldset disabled={configLocked} className="flex flex-col gap-3">
            <legend className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-[rgba(245,230,210,0.6)]">Tamaño</legend>
            <div className="grid grid-cols-3 gap-2">
              {BOXES.map((b) => {
                const fits = b.capacity >= totals.space
                const on = s.box === b.code
                return (
                  <button
                    key={b.code}
                    type="button"
                    disabled={!fits}
                    onClick={() => {
                      sound.play("tap")
                      set({ box: b.code })
                    }}
                    aria-pressed={on}
                    className={`relative flex flex-col items-center gap-0.5 rounded-2xl px-2 py-3 text-center transition disabled:opacity-30 ${on ? "bg-[var(--brand-ivory)] text-[var(--brand-primary)]" : "bg-[rgba(245,230,210,0.06)] hover:bg-[rgba(245,230,210,0.12)]"}`}
                  >
                    {b.code === recommended && (
                      <span className="absolute -top-2.5 rounded-full bg-[var(--brand-accent)] px-2 py-0.5 text-[10px] font-bold text-[#3a0230]">Chispita</span>
                    )}
                    <span className="text-sm font-bold">{b.name}</span>
                    <span className={`text-[11px] ${on ? "text-[var(--brand-muted)]" : "text-[rgba(245,230,210,0.6)]"}`}>{b.capacity} lugares</span>
                  </button>
                )
              })}
            </div>
          </fieldset>
          <fieldset disabled={configLocked}>
            <legend className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-[rgba(245,230,210,0.6)]">Color de la caja</legend>
            <div className="flex gap-5">
              {FINISHES.map((f) => (
                <Swatch key={f.id} color={f.color} label={f.name} active={s.finish === f.id} onClick={() => set({ finish: f.id })} />
              ))}
            </div>
          </fieldset>
          <fieldset disabled={configLocked}>
            <legend className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-[rgba(245,230,210,0.6)]">Papel de adentro</legend>
            <div className="flex gap-5">
              {FILLINGS.map((f) => (
                <Swatch key={f.id} color={f.color} label={f.name} active={s.filling === f.color} onClick={() => set({ filling: f.color })} />
              ))}
            </div>
          </fieldset>
        </div>

        {phase === "config" && (
          <div className="xp-rise flex flex-col gap-3">
            <p className="font-serif-xp text-2xl italic">¿La ordenás vos o la ordeno yo?</p>
            <div className="grid grid-cols-2 gap-3">
              <GoldButton variant="ghost" onClick={startManual}>
                La ordeno yo
              </GoldButton>
              <GoldButton onClick={() => startAuto()}>Ordenala vos ✨</GoldButton>
            </div>
          </div>
        )}
        {phase === "done" && (
          <div className="xp-pop flex flex-col gap-3">
            {saved ? (
              <p className="rounded-2xl bg-[rgba(254,194,3,0.12)] p-3 text-sm font-semibold text-[var(--brand-accent)]">✓ Fecha anotada. La vas a ver en Mi RegalarIA.</p>
            ) : (
              <GoldButton variant="ivory" onClick={() => setDates(true)}>
                📅 Anotar mis fechas importantes
              </GoldButton>
            )}
            <GoldButton onClick={() => addToCart("viaje")}>
              Agregar al carrito y seguir <span aria-hidden>→</span>
            </GoldButton>
            <GoldButton variant="ghost" onClick={() => addToCart("elegir")}>
              + Agregar al carrito y armar otra caja
            </GoldButton>
            <button type="button" onClick={again} className="text-sm font-semibold text-[rgba(245,230,210,0.7)] hover:text-[var(--brand-ivory)]">
              Volver a armarla
            </button>
          </div>
        )}
        <div className="flex items-center justify-between rounded-2xl bg-[rgba(245,230,210,0.05)] px-4 py-3 text-sm">
          <span className="text-[rgba(245,230,210,0.7)]">Tu regalo, con la caja</span>
          <span className="font-bold text-[var(--brand-accent)]">{money(totals.gifts + totals.box)}</span>
        </div>
      </aside>
      {dates && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[rgba(20,1,16,0.75)] p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Anotar fechas importantes">
          <div className="xp-pop my-auto w-full max-w-xl rounded-[28px] bg-[#2a0322] p-6 ring-1 ring-[rgba(254,194,3,0.3)]">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="font-serif-xp text-3xl italic">Una fecha que no quieras olvidar</h2>
              <button type="button" onClick={() => setDates(false)} aria-label="Cerrar" className="h-9 w-9 shrink-0 rounded-full hover:bg-[rgba(245,230,210,0.1)]">
                ✕
              </button>
            </div>
            <DateForm
              defaultPerson={s.letter.to}
              onSaved={() => {
                setSaved(true)
                setDates(false)
              }}
            />
          </div>
        </div>
      )}
    </div>
  )
}
