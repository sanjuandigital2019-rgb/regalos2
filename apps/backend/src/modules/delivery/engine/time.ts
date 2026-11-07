import { MedusaError } from "@medusajs/framework/utils"

/**
 * Utilidades de fecha y hora local. El motor trabaja con fechas "YYYY-MM-DD"
 * y horas "HH:MM" en hora de Argentina, sin depender de la zona del servidor.
 */

const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/
const YMD = /^(\d{4})-(\d{2})-(\d{2})$/

export function toMinutes(hhmm: string): number {
  if (hhmm === "24:00") {
    return 24 * 60
  }
  const match = HHMM.exec(hhmm)
  if (!match) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Hora invalida: "${hhmm}" (se espera HH:MM)`
    )
  }
  return Number(match[1]) * 60 + Number(match[2])
}

export function fromMinutes(minutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, Math.round(minutes)))
  const h = Math.floor(clamped / 60)
  const m = clamped % 60
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`
}

function parseDate(ymd: string): [number, number, number] {
  const match = YMD.exec(ymd)
  if (!match) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Fecha invalida: "${ymd}" (se espera YYYY-MM-DD)`
    )
  }
  return [Number(match[1]), Number(match[2]), Number(match[3])]
}

/** 0 = domingo ... 6 = sabado */
export function weekdayOf(ymd: string): number {
  const [y, m, d] = parseDate(ymd)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

export function addDays(ymd: string, days: number): string {
  const [y, m, d] = parseDate(ymd)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

/** Compara fechas "YYYY-MM-DD": negativo si a es anterior a b. */
export function compareDates(a: string, b: string): number {
  parseDate(a)
  parseDate(b)
  return a < b ? -1 : a > b ? 1 : 0
}
