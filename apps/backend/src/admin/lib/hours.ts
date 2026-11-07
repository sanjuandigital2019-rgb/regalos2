import { OpeningHour } from "./types"

export const WEEKDAY_NAMES = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"]
const SHORT = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"]
/** Semana empezando el lunes */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]

const intervalsOf = (hours: OpeningHour[], weekday: number) =>
  hours
    .filter((h) => h.weekday === weekday)
    .sort((a, b) => a.opens_at.localeCompare(b.opens_at))
    .map((h) => `${h.opens_at}–${h.closes_at}`)
    .join(" y ")

/** "Lun a Sáb 09:00–20:00 · Dom cerrado" */
export function summarizeHours(hours: OpeningHour[]): string {
  if (!hours.length) {
    return "Sin horarios"
  }
  const groups: { from: number; to: number; text: string }[] = []
  for (const day of WEEK_ORDER) {
    const text = intervalsOf(hours, day) || "cerrado"
    const last = groups[groups.length - 1]
    if (last && last.text === text) {
      last.to = day
    } else {
      groups.push({ from: day, to: day, text })
    }
  }
  return groups
    .map((g) => {
      const days = g.from === g.to ? SHORT[g.from] : `${SHORT[g.from]} a ${SHORT[g.to]}`
      return `${days} ${g.text}`
    })
    .join(" · ")
}
