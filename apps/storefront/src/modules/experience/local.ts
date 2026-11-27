"use client"

import { useCallback, useEffect, useState } from "react"

/**
 * Lo que la demo guarda en este navegador: la cuenta simulada de Google, los regalos comprados,
 * las fechas importantes y los proveedores. Con el sistema en línea esto pasa a la base de datos
 * (las fechas ya existen allá como "personas importantes", con el mismo formato).
 */

export type Profile = { name: string; email: string; avatar: string; consent: boolean }

export type OrderRecord = {
  code: string
  createdAt: string
  customer: string
  email: string
  comboName: string
  audience: string
  items: string[]
  box: string
  total: number
  shipping: number
  mode: "envio" | "retiro"
  destination: string
  slot: string
  day: string
  hasAudio: boolean
  hasLetter: boolean
  status: "pagado" | "armando" | "en_camino" | "entregado"
}

export type DateKind = "birthday" | "anniversary" | "other"
export type SavedDate = {
  id: string
  person: string
  relationship: string
  kind: DateKind
  label: string
  month: number
  day: number
  remind_days_before: number
  interests: string[]
}

export type Supplier = {
  id: string
  name: string
  category: string
  contact: string
  phone: string
  products: number
  terms: string
  notes: string
  active: boolean
  createdAt: string
}

const KEYS = {
  profile: "regalaria-perfil",
  orders: "regalaria-pedidos",
  dates: "regalaria-fechas",
  suppliers: "regalaria-proveedores",
} as const

function read<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}
function write(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
    window.dispatchEvent(new CustomEvent("regalaria-store", { detail: key }))
  } catch {}
}

/** Estado guardado en el navegador, que se actualiza en todas las pantallas a la vez */
function useStored<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(fallback)
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    setValue(read(key, fallback))
    setLoaded(true)
    const onChange = (e: Event) => {
      const k = (e as CustomEvent).detail ?? (e as StorageEvent).key
      if (k === key) setValue(read(key, fallback))
    }
    window.addEventListener("regalaria-store", onChange)
    window.addEventListener("storage", onChange)
    return () => {
      window.removeEventListener("regalaria-store", onChange)
      window.removeEventListener("storage", onChange)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  const save = useCallback(
    (next: T | ((prev: T) => T)) => {
      const v = typeof next === "function" ? (next as (p: T) => T)(read(key, fallback)) : next
      write(key, v)
      setValue(v)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key]
  )
  return [value, save, loaded] as const
}

export const useProfile = () => useStored<Profile | null>(KEYS.profile, null)
export const useOrders = () => useStored<OrderRecord[]>(KEYS.orders, [])
export const useDates = () => useStored<SavedDate[]>(KEYS.dates, [])
export const useSuppliers = () => useStored<Supplier[] | null>(KEYS.suppliers, null)

export const newId = () => Math.random().toString(36).slice(2, 10)

export const DATE_KIND_LABEL: Record<DateKind, string> = {
  birthday: "Cumpleaños",
  anniversary: "Aniversario",
  other: "Fecha especial",
}

/** Días que faltan hasta la próxima vez que llega ese día y mes */
export function daysUntil(month: number, day: number, from = new Date()) {
  const today = new Date(from.getFullYear(), from.getMonth(), from.getDate())
  let next = new Date(today.getFullYear(), month - 1, day)
  if (next < today) next = new Date(today.getFullYear() + 1, month - 1, day)
  return Math.round((next.getTime() - today.getTime()) / 86_400_000)
}

/** Tercer domingo de un mes (Día del Padre, de la Madre, de las Infancias) */
function thirdSunday(year: number, monthIndex: number) {
  const first = new Date(year, monthIndex, 1)
  const offset = (7 - first.getDay()) % 7
  return new Date(year, monthIndex, 1 + offset + 14)
}

/** Fechas que en Argentina todos recuerdan (o casi) */
export function argentineDates(year: number) {
  return [
    { id: "san-valentin", label: "San Valentín", date: new Date(year, 1, 14), combo: "adultos-brindis" },
    { id: "padre", label: "Día del Padre", date: thirdSunday(year, 5), combo: "hombre-mate" },
    { id: "amigo", label: "Día del Amigo", date: new Date(year, 6, 20), combo: "adultos-cafe" },
    { id: "infancias", label: "Día de las Infancias", date: thirdSunday(year, 7), combo: "ninos-aventura" },
    { id: "primavera", label: "Día de la Primavera", date: new Date(year, 8, 21), combo: "mujer-verde" },
    { id: "madre", label: "Día de la Madre", date: thirdSunday(year, 9), combo: "mujer-spa" },
    { id: "navidad", label: "Navidad", date: new Date(year, 11, 25), combo: "vos-dulce" },
  ]
}
