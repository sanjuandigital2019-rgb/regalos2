/**
 * Recordatorios de fechas importantes. Codigo puro: las fechas son texto
 * YYYY-MM-DD en hora de Argentina, igual que en el resto de la logistica.
 */

export type ReminderDate = {
  month: number
  day: number
  remind_days_before: number
  last_reminded_year: number | null
}

const pad = (n: number) => String(n).padStart(2, "0")

const isLeap = (year: number) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0

const toUtc = (date: string) => {
  const [y, m, d] = date.split("-").map(Number)
  return Date.UTC(y, m - 1, d)
}

/** Proxima vez que cae la fecha, desde hoy inclusive. El 29/2 cae el 28/2 en anos comunes. */
export function nextOccurrence(month: number, day: number, today: string): string {
  const year = Number(today.slice(0, 4))
  const on = (y: number) => {
    const d = month === 2 && day === 29 && !isLeap(y) ? 28 : day
    return `${y}-${pad(month)}-${pad(d)}`
  }
  const thisYear = on(year)
  return thisYear >= today ? thisYear : on(year + 1)
}

export const daysBetween = (from: string, to: string) => Math.round((toUtc(to) - toUtc(from)) / 86_400_000)

/** Hay que avisar si falta la anticipacion elegida (o menos) y no se avisó ya por esta ocurrencia. */
export function dueReminder(
  date: ReminderDate,
  today: string
): { occurrence: string; days_until: number } | null {
  const occurrence = nextOccurrence(date.month, date.day, today)
  const days_until = daysBetween(today, occurrence)
  const year = Number(occurrence.slice(0, 4))
  if (days_until > date.remind_days_before || date.last_reminded_year === year) {
    return null
  }
  return { occurrence, days_until }
}

/**
 * Dias del calendario (mes y dia) desde hoy hasta dentro de `days` dias. Sirve
 * para pedirle a la base solo las fechas que pueden tocar aviso. En anos comunes
 * el 28/2 suma el 29/2, porque esos cumpleanos se avisan ese dia.
 */
export function upcomingMonthDays(today: string, days: number): { month: number; day: number }[] {
  const start = toUtc(today)
  const out: { month: number; day: number }[] = []
  for (let i = 0; i <= days; i++) {
    const d = new Date(start + i * 86_400_000)
    const month = d.getUTCMonth() + 1
    const day = d.getUTCDate()
    out.push({ month, day })
    if (month === 2 && day === 28 && !isLeap(d.getUTCFullYear())) {
      out.push({ month: 2, day: 29 })
    }
  }
  return out
}
