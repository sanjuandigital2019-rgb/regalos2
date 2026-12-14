/**
 * Reglas de la fecha, franja e instrucciones de entrega que el cliente elige en
 * el checkout (cart.metadata). La tienda ya las respeta, pero el servidor no
 * confia en ella: cualquiera puede llamar a la API con otra cosa.
 *
 * Fecha y franja son opcionales: sin ellas se entrega lo antes posible.
 */

/** Hasta cuantos dias para adelante se puede programar una entrega. */
export const MAX_ADVANCE_DAYS = 90
export const MAX_INSTRUCTIONS_LENGTH = 300

export type WindowChoice = { starts_at: string; ends_at: string }

export type DeliveryChoice = {
  date: string | null
  window: WindowChoice | null
  instructions: string | null
}

type Context = {
  /** Fecha y hora actuales en Argentina */
  today: string
  now: string
  /** Franjas activas */
  windows: WindowChoice[]
}

const DATE = /^\d{4}-\d{2}-\d{2}$/

function isCalendarDate(value: string): boolean {
  if (!DATE.test(value)) return false
  const d = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** true si la clave existe en el objeto (aunque sea null). */
const has = (meta: Record<string, unknown>, key: string) => Object.prototype.hasOwnProperty.call(meta, key)

/**
 * Lee la eleccion desde metadata y la valida. Devuelve el mensaje para el cliente
 * si algo no corresponde; null si esta bien.
 */
export function deliveryChoiceProblem(meta: Record<string, unknown>, ctx: Context): string | null {
  const date = meta.delivery_date
  const window = meta.delivery_window
  const instructions = meta.delivery_instructions

  if (has(meta, "delivery_date") && date !== null) {
    if (typeof date !== "string" || !isCalendarDate(date)) {
      return "La fecha de entrega no es válida."
    }
    if (date < ctx.today) {
      return "La fecha de entrega ya pasó. Elegí otro día."
    }
    if (date > addDays(ctx.today, MAX_ADVANCE_DAYS)) {
      return `Podés programar la entrega hasta ${MAX_ADVANCE_DAYS} días para adelante.`
    }
  }

  if (has(meta, "delivery_window") && window !== null) {
    const w = window as Partial<WindowChoice> | undefined
    const match =
      w && typeof w === "object" && ctx.windows.find((x) => x.starts_at === w.starts_at && x.ends_at === w.ends_at)
    if (!match) {
      return "Esa franja horaria no está disponible. Elegí otra."
    }
    // Para hoy, la franja tiene que seguir abierta
    const day = typeof date === "string" ? date : ctx.today
    if (day === ctx.today && match.ends_at <= ctx.now) {
      return "Esa franja de hoy ya terminó. Elegí otra franja u otro día."
    }
  }

  if (has(meta, "delivery_instructions") && instructions !== null) {
    if (typeof instructions !== "string") {
      return "Las instrucciones de entrega no son válidas."
    }
    if (instructions.length > MAX_INSTRUCTIONS_LENGTH) {
      return `Las instrucciones pueden tener hasta ${MAX_INSTRUCTIONS_LENGTH} caracteres.`
    }
  }

  return null
}

/** Lo que eligio el cliente, ya validado, en forma comoda. */
export function readDeliveryChoice(meta: Record<string, unknown> | null | undefined): DeliveryChoice {
  const m = meta ?? {}
  const w = m.delivery_window as Partial<WindowChoice> | null | undefined
  return {
    date: typeof m.delivery_date === "string" ? m.delivery_date : null,
    window:
      w && typeof w.starts_at === "string" && typeof w.ends_at === "string"
        ? { starts_at: w.starts_at, ends_at: w.ends_at }
        : null,
    instructions: typeof m.delivery_instructions === "string" ? m.delivery_instructions : null,
  }
}

export const FULL_WINDOW_MESSAGE = "Esa franja ya está completa. Elegí otra franja u otro día."
