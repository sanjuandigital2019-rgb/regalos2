"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"

import { LatLng, Route, todoEnvioPrice as todoEnvio } from "@modules/demo/data"
import { BoxCode, boxByCode, Combo, comboById, FinishId, giftByHandle, recommendBox, RibbonId, usedSpace } from "./catalog"
import type { XpStep } from "./ui"
import { XP_STEPS } from "./ui"

export type LetterFont = "pinyon" | "apple" | "fell"

export type Letter = { to: string; from: string; text: string; font: LetterFont; audioUrl: string | null; audioSeconds: number }

/** Una caja ya armada, esperando en el carrito */
export type CartBox = { id: string; name: string; items: string[]; box: BoxCode; finish: FinishId; ribbon: RibbonId; filling: string; letter: Letter }

const CART_KEY = "regalaria-carrito"
const EMPTY_LETTER: Letter = { to: "", from: "", text: "", font: "pinyon", audioUrl: null, audioSeconds: 0 }

export const boxPrice = (b: Pick<CartBox, "items" | "box">) => b.items.reduce((n, h) => n + (giftByHandle(h)?.price ?? 0), 0) + boxByCode(b.box).price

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
  cart: CartBox[]
  /** Las cajas del último pago, para mostrar sus QR */
  paid: CartBox[]
  dest: { label: string; detail: string; pos: LatLng } | null
  route: Route | null
  origin: { name: string; pos: LatLng } | null
  slot: "manana" | "tarde" | "noche"
  day: "hoy" | "manana"
  forMe: boolean
  orderCode: string | null
}

const FILLING = "#f3e7d3"

function fromCombo(c: Combo | undefined): Partial<XpState> {
  if (!c) return {}
  // El moño es siempre dorado: no se elige
  return { comboId: c.id, items: [...c.items], box: c.box, finish: c.finish, ribbon: "dorado" }
}

type Api = {
  s: XpState
  set: (patch: Partial<XpState>) => void
  go: (step: XpStep) => void
  next: () => void
  chooseCombo: (id: string) => void
  toggleItem: (handle: string) => void
  /** gifts es la caja que se está armando; cart y total, lo que se paga */
  totals: { gifts: number; box: number; cart: number; shipping: number; total: number; space: number; capacity: number }
  addToCart: (then: "elegir" | "viaje") => void
  removeFromCart: (id: string) => void
  combo: Combo | undefined
}

const Ctx = createContext<Api | null>(null)

export function XpProvider({ children, initialCombo, forMe }: { children: React.ReactNode; initialCombo?: string; forMe?: boolean }) {
  const [s, setS] = useState<XpState>(() => ({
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
    cart: [],
    paid: [],
    dest: null,
    route: null,
    origin: null,
    slot: "tarde",
    day: "hoy",
    forMe: !!forMe,
    orderCode: null,
    ...fromCombo(initialCombo ? comboById(initialCombo) : undefined),
  }))

  // El carrito se guarda en el navegador (el audio no: solo vive mientras la página está abierta)
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(CART_KEY) ?? "[]") as CartBox[]
      if (Array.isArray(saved) && saved.length) setS((p) => ({ ...p, cart: saved.filter((b) => Array.isArray(b.items) && b.letter) }))
    } catch {}
    setLoaded(true)
  }, [])
  useEffect(() => {
    if (!loaded) return
    try {
      window.localStorage.setItem(CART_KEY, JSON.stringify(s.cart.map((b) => ({ ...b, letter: { ...b.letter, audioUrl: null, audioSeconds: 0 } }))))
    } catch {}
  }, [s.cart, loaded])

  const addToCart = useCallback((then: "elegir" | "viaje") => {
    setS((p) => {
      if (!p.items.length) return p
      const entry: CartBox = {
        id: Math.random().toString(36).slice(2, 9),
        name: (p.comboId && comboById(p.comboId)?.name) || "Armada a tu gusto",
        items: p.items,
        box: p.box,
        finish: p.finish,
        ribbon: p.ribbon,
        filling: p.filling,
        letter: p.letter,
      }
      const i = XP_STEPS.findIndex((x) => x.id === then)
      return { ...p, cart: [...p.cart, entry], items: [], comboId: null, box: "M", letter: { ...EMPTY_LETTER, from: p.letter.from }, arranged: false, step: then, reached: i }
    })
    window.scrollTo({ top: 0, behavior: "smooth" })
  }, [])
  const removeFromCart = useCallback((id: string) => setS((p) => ({ ...p, cart: p.cart.filter((b) => b.id !== id) })), [])

  const set = useCallback((patch: Partial<XpState>) => setS((p) => ({ ...p, ...patch })), [])
  const go = useCallback(
    (step: XpStep) => {
      setS((p) => {
        const i = XP_STEPS.findIndex((x) => x.id === step)
        return { ...p, step, reached: Math.max(p.reached, i) }
      })
      window.scrollTo({ top: 0, behavior: "smooth" })
    },
    []
  )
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
      const box = recommendBox(items)
      return { ...p, items, box, comboId: null, arranged: false }
    })
  }, [])

  const totals = useMemo(() => {
    const gifts = s.items.reduce((n, h) => n + (giftByHandle(h)?.price ?? 0), 0)
    const box = boxByCode(s.box).price
    const shipping = s.route ? todoEnvio(s.route.km, s.slot === "noche") : 0
    const cart = s.cart.reduce((n, b) => n + boxPrice(b), 0)
    return { gifts, box, cart, shipping, total: cart + shipping, space: usedSpace(s.items), capacity: boxByCode(s.box).capacity }
  }, [s.items, s.box, s.route, s.slot, s.cart])

  const api = useMemo<Api>(
    () => ({ s, set, go, next, chooseCombo, toggleItem, totals, addToCart, removeFromCart, combo: s.comboId ? comboById(s.comboId) : undefined }),
    [s, set, go, next, chooseCombo, toggleItem, totals, addToCart, removeFromCart]
  )
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export function useXp() {
  const c = useContext(Ctx)
  if (!c) throw new Error("useXp fuera de XpProvider")
  return c
}
