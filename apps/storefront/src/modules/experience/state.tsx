"use client"

import { createContext, useCallback, useContext, useMemo, useState } from "react"

import { LatLng, Route, todoEnvioPrice as todoEnvio } from "@modules/demo/data"
import { BoxCode, boxByCode, Combo, comboById, FinishId, giftByHandle, recommendBox, RibbonId, usedSpace } from "./catalog"
import type { XpStep } from "./ui"
import { XP_STEPS } from "./ui"

export type LetterFont = "pinyon" | "apple" | "fell"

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
  letter: { to: string; from: string; text: string; font: LetterFont; audioUrl: string | null; audioSeconds: number }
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
  totals: { gifts: number; box: number; shipping: number; total: number; space: number; capacity: number }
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
    letter: { to: "", from: "", text: "", font: "pinyon", audioUrl: null, audioSeconds: 0 },
    dest: null,
    route: null,
    origin: null,
    slot: "tarde",
    day: "hoy",
    forMe: !!forMe,
    orderCode: null,
    ...fromCombo(initialCombo ? comboById(initialCombo) : undefined),
  }))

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
      // La caja crece sola si no entra; si sobra lugar, queda la elegida
      const need = recommendBox(items)
      const box = boxByCode(need).capacity > boxByCode(p.box).capacity ? need : p.box
      return { ...p, items, box, comboId: null, arranged: false }
    })
  }, [])

  const totals = useMemo(() => {
    const gifts = s.items.reduce((n, h) => n + (giftByHandle(h)?.price ?? 0), 0)
    const box = boxByCode(s.box).price
    const shipping = s.route ? todoEnvio(s.route.km, s.slot === "noche") : 0
    return { gifts, box, shipping, total: gifts + box + shipping, space: usedSpace(s.items), capacity: boxByCode(s.box).capacity }
  }, [s.items, s.box, s.route, s.slot])

  const api = useMemo<Api>(
    () => ({ s, set, go, next, chooseCombo, toggleItem, totals, combo: s.comboId ? comboById(s.comboId) : undefined }),
    [s, set, go, next, chooseCombo, toggleItem, totals]
  )
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export function useXp() {
  const c = useContext(Ctx)
  if (!c) throw new Error("useXp fuera de XpProvider")
  return c
}
