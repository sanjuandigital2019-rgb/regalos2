import { MedusaError } from "@medusajs/framework/utils"
import { toMinutes, weekdayOf } from "./time"
import { Assignment, Quote, RateConfig } from "./types"

function ceilTo(value: number, step: number): number {
  if (step <= 0) {
    return Math.round(value * 100) / 100
  }
  return Math.ceil(Math.round(value * 100) / 100 / step) * step
}

/**
 * Factor de franja para una fecha y hora de inicio de franja.
 * Si aplican varios recargos, se usa el mayor (no se acumulan).
 */
export function slotFactor(
  rate: RateConfig,
  date: string,
  windowStartsAt: string
): { factor: number; label: string | null } {
  const weekday = weekdayOf(date)
  const isHoliday = rate.holidays.includes(date)
  const start = toMinutes(windowStartsAt)

  let best = { factor: 1, label: null as string | null }
  for (const s of rate.surcharges) {
    if (s.weekday !== null && s.weekday !== undefined && s.weekday !== weekday) {
      continue
    }
    if (s.holidays_only && !isHoliday) {
      continue
    }
    if (s.starts_at && start < toMinutes(s.starts_at)) {
      continue
    }
    if (s.ends_at && start >= toMinutes(s.ends_at)) {
      continue
    }
    if (s.factor > best.factor) {
      best = { factor: s.factor, label: s.label }
    }
  }
  return best
}

/**
 * Cotiza el envio de una asignacion:
 * envio = (base + km x por_km) x factor de franja x factor de demanda
 * redondeado hacia arriba, mas el recargo por division si corresponde.
 */
export function quoteDelivery(
  rate: RateConfig,
  assignments: Assignment[],
  date: string,
  windowStartsAt: string
): Quote {
  if (!assignments.length) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "No hay asignaciones para cotizar")
  }
  const distanceKm = Math.max(...assignments.map((a) => a.distance_km))
  const maxLoad = Math.max(...assignments.map((a) => a.load_ratio))
  const slot = slotFactor(rate, date, windowStartsAt)
  const demandFactor = maxLoad >= rate.demand_threshold ? rate.demand_factor : 1
  const distanceAmount = Math.round(distanceKm * rate.per_km_amount * 100) / 100
  const split = assignments.length > 1
  const splitSurcharge = split ? rate.split_surcharge_amount : 0

  const subtotal = (rate.base_amount + distanceAmount) * slot.factor * demandFactor
  return {
    currency_code: rate.currency_code,
    distance_km: distanceKm,
    base_amount: rate.base_amount,
    distance_amount: distanceAmount,
    slot_factor: slot.factor,
    slot_label: slot.label,
    demand_factor: demandFactor,
    split_surcharge_amount: splitSurcharge,
    total: ceilTo(subtotal, rate.round_to) + splitSurcharge,
  }
}
