"use client"

import { createContext, useContext, useMemo, useState } from "react"

import {
  BoxCode,
  boxBySize,
  FREE_SHIPPING_FROM,
  LatLng,
  productByHandle,
  Route,
  SlotId,
  StockPointId,
  todoEnvioPrice,
} from "./data"

export type DemoState = {
  camino: "ya" | "ayuda" | "explorar"
  box: BoxCode
  items: string[]
  extras: string[]
  ribbon: string
  filling: string
  dedication: string
  recipient: { name: string; phone: string }
  mode: "envio" | "retiro"
  dest: { pos: LatLng; label: string } | null
  route: Route | null
  /** Punto que arma el regalo: el más cercano al destino o el elegido para retirar */
  point: StockPointId
  slot: SlotId
  day: "hoy" | "manana" | "programar"
  loggedIn: boolean
  paid: boolean
  codes: { order: string; tracking: string; delivery: string; pickup: string }
}

type Ctx = {
  s: DemoState
  set: (patch: Partial<DemoState>) => void
  totals: {
    box: number
    products: number
    extras: number
    subtotal: number
    shippingNormal: number
    shipping: number
    freeShipping: boolean
    missingForFree: number
    total: number
    capacityUsed: number
    capacity: number
  }
  next: () => void
}

const DemoContext = createContext<Ctx | null>(null)

export function useDemo() {
  const ctx = useContext(DemoContext)
  if (!ctx) throw new Error("useDemo fuera de la demo")
  return ctx
}

const code = (prefix: string, n: number, chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789") =>
  prefix + Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join("")

export function initialState(preset: Partial<DemoState>): DemoState {
  return {
    camino: "explorar",
    box: "M",
    items: [],
    extras: [],
    ribbon: "ciruela",
    filling: "kraft",
    dedication: "",
    recipient: { name: "Laura", phone: "264 000-0000" },
    mode: "envio",
    dest: null,
    route: null,
    point: "centro",
    slot: "tarde",
    day: "hoy",
    loggedIn: false,
    paid: false,
    codes: {
      order: code("RG-", 5, "0123456789"),
      tracking: code("TE-", 8),
      delivery: code("", 4, "0123456789"),
      pickup: code("RET-", 4, "0123456789"),
    },
    ...preset,
  }
}

export function DemoProvider({
  preset,
  next,
  children,
}: {
  preset: Partial<DemoState>
  next: () => void
  children: React.ReactNode
}) {
  const [s, setS] = useState<DemoState>(() => initialState(preset))

  const totals = useMemo(() => {
    const size = boxBySize(s.box)
    const products = s.items.reduce((sum, h) => sum + (productByHandle(h)?.price ?? 0), 0)
    const extras = s.extras.reduce((sum, h) => sum + (productByHandle(h)?.price ?? 0), 0)
    const subtotal = size.price + products + extras
    const shippingNormal = s.mode === "envio" && s.route ? todoEnvioPrice(s.route.km, s.slot === "noche") : 0
    const freeShipping = s.mode === "envio" && subtotal >= FREE_SHIPPING_FROM
    const shipping = s.mode === "retiro" || freeShipping ? 0 : shippingNormal
    const capacityUsed = s.items.reduce((sum, h) => sum + (productByHandle(h)?.size ?? 1), 0)
    return {
      box: size.price,
      products,
      extras,
      subtotal,
      shippingNormal,
      shipping,
      freeShipping,
      missingForFree: Math.max(0, FREE_SHIPPING_FROM - subtotal),
      total: subtotal + shipping,
      capacityUsed,
      capacity: size.capacity,
    }
  }, [s])

  const value = useMemo<Ctx>(
    () => ({ s, set: (patch) => setS((prev) => ({ ...prev, ...patch })), totals, next }),
    [s, totals, next]
  )
  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>
}
