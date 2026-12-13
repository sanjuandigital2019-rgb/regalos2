"use client"

import { createContext, useCallback, useContext, useMemo, useState } from "react"

import { addGiftBoxToCart } from "@lib/data/cart"
import { BoxCode, boxByCode, CARD, Combo, comboById, FinishId, giftByHandle, recommendBox, RibbonId, usedSpace } from "./catalog"
import type { XpStep } from "./ui"
import { XP_STEPS } from "./ui"

export type LetterFont = "pinyon" | "apple" | "fell"

export type Letter = { to: string; from: string; text: string; font: LetterFont }

const EMPTY_LETTER: Letter = { to: "", from: "", text: "", font: "pinyon" }

export type XpState = {
  step: XpStep
  reached: number
  comboId: string | null
  items: string[]
  box: BoxCode
  finish: FinishId
  ribbon: RibbonId
  filling: string
  arranged: boolean
  letter: Letter
  forMe: boolean
  /** La ultima caja que se agrego al carrito, para el paso final */
  added: { name: string; items: string[]; to: string } | null
}

const FILLING = "#f3e7d3"

function fromCombo(c: Combo | undefined): Partial<XpState> {
  if (!c) return {}
  // El moño es siempre dorado: no se elige
  return { comboId: c.id, items: [...c.items], box: c.box, finish: c.finish, ribbon: "dorado" }
}

/** El texto de la tarjeta: para quién, la dedicatoria y de quién */
export function cardMessage(letter: Letter): string {
  const text = letter.text.trim()
  if (!text) return ""
  return [letter.to.trim() && `Para ${letter.to.trim()}:`, text, letter.from.trim() && `— ${letter.from.trim()}`]
    .filter(Boolean)
    .join("\n")
}

type Api = {
  s: XpState
  set: (patch: Partial<XpState>) => void
  go: (step: XpStep) => void
  next: () => void
  chooseCombo: (id: string) => void
  toggleItem: (handle: string) => void
  totals: { gifts: number; box: number; card: number; total: number; space: number; capacity: number }
  /** Agrega la caja al carrito real. Devuelve el motivo si no se pudo. */
  addToCart: (countryCode: string) => Promise<string | null>
  /** Empieza otra caja, conservando quien firma */
  startOver: () => void
  combo: Combo | undefined
}

const Ctx = createContext<Api | null>(null)

const initialState = (initialCombo?: string, forMe?: boolean): XpState => ({
  step: "elegir",
  reached: 0,
  comboId: null,
  items: [],
  box: "M",
  finish: "ciruela",
  ribbon: "dorado",
  filling: FILLING,
  arranged: false,
  letter: EMPTY_LETTER,
  forMe: !!forMe,
  added: null,
  ...fromCombo(initialCombo ? comboById(initialCombo) : undefined),
})

export function XpProvider({ children, initialCombo, forMe }: { children: React.ReactNode; initialCombo?: string; forMe?: boolean }) {
  const [s, setS] = useState<XpState>(() => initialState(initialCombo, forMe))

  const set = useCallback((patch: Partial<XpState>) => setS((p) => ({ ...p, ...patch })), [])
  const go = useCallback((step: XpStep) => {
    setS((p) => {
      const i = XP_STEPS.findIndex((x) => x.id === step)
      return { ...p, step, reached: Math.max(p.reached, i) }
    })
    window.scrollTo({ top: 0, behavior: "smooth" })
  }, [])
  const next = useCallback(() => {
    setS((p) => {
      const i = XP_STEPS.findIndex((x) => x.id === p.step)
      const n = Math.min(XP_STEPS.length - 1, i + 1)
      return { ...p, step: XP_STEPS[n].id, reached: Math.max(p.reached, n) }
    })
    window.scrollTo({ top: 0, behavior: "smooth" })
  }, [])

  const chooseCombo = useCallback((id: string) => {
    setS((p) => ({ ...p, ...fromCombo(comboById(id)), arranged: false }))
  }, [])

  const toggleItem = useCallback((handle: string) => {
    setS((p) => {
      const items = p.items.includes(handle) ? p.items.filter((h) => h !== handle) : [...p.items, handle]
      // Se propone la caja justa; en el paso de la caja se puede elegir una más grande
      return { ...p, items, box: recommendBox(items), comboId: null, arranged: false }
    })
  }, [])

  const addToCart = useCallback(
    async (countryCode: string) => {
      if (!s.items.length) return "La caja está vacía."
      const message = cardMessage(s.letter)
      if (message && !CARD) return "Ahora no tenemos tarjetas para la dedicatoria. Probá más tarde o seguí sin mensaje."
      const counts = new Map<string, number>()
      for (const handle of s.items) {
        const gift = giftByHandle(handle)
        if (!gift) return "Uno de los regalos ya no está disponible. Elegí otro."
        counts.set(gift.variant_id, (counts.get(gift.variant_id) ?? 0) + 1)
      }
      if (message && CARD) counts.set(CARD.variant_id, 1)
      const { error } = await addGiftBoxToCart({
        countryCode,
        size_code: s.box,
        lines: Array.from(counts).map(([variant_id, quantity]) => ({ variant_id, quantity })),
        message: message || null,
        finish: s.finish,
      })
      if (error) return error
      const name = (s.comboId && comboById(s.comboId)?.name) || "Armada a tu gusto"
      setS((p) => {
        const i = XP_STEPS.findIndex((x) => x.id === "listo")
        return { ...p, added: { name, items: p.items, to: p.letter.to }, step: "listo", reached: i }
      })
      window.scrollTo({ top: 0, behavior: "smooth" })
      return null
    },
    [s.items, s.letter, s.box, s.finish, s.comboId]
  )

  const startOver = useCallback(() => {
    setS((p) => ({ ...initialState(undefined, p.forMe), letter: { ...EMPTY_LETTER, from: p.letter.from } }))
    window.scrollTo({ top: 0, behavior: "smooth" })
  }, [])

  const totals = useMemo(() => {
    const gifts = s.items.reduce((n, h) => n + (giftByHandle(h)?.price ?? 0), 0)
    const box = boxByCode(s.box).price
    const card = cardMessage(s.letter) && CARD ? CARD.price : 0
    return { gifts, box, card, total: gifts + box + card, space: usedSpace(s.items), capacity: boxByCode(s.box).capacity }
  }, [s.items, s.box, s.letter])

  const api = useMemo<Api>(
    () => ({ s, set, go, next, chooseCombo, toggleItem, totals, addToCart, startOver, combo: s.comboId ? comboById(s.comboId) : undefined }),
    [s, set, go, next, chooseCombo, toggleItem, totals, addToCart, startOver]
  )
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export function useXp() {
  const c = useContext(Ctx)
  if (!c) throw new Error("useXp fuera de XpProvider")
  return c
}
