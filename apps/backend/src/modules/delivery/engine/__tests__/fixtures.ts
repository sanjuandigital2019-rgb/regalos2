import { PointCandidate, RateConfig } from "../types"

const weekdays = (from: number, to: number, opens_at: string, closes_at: string) =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ weekday: from + i, opens_at, closes_at }))

export const CHOCOLATE = "inv_chocolate_premium"
export const VINO = "inv_vino_malbec"

// Ejemplo del brief: Chocolate Premium 10 en Centro, 5 en Norte, 0 en Sur
export function buildPoints(): PointCandidate[] {
  return [
    {
      id: "sloc_centro",
      name: "Punto Centro",
      latitude: -34.6037,
      longitude: -58.3816,
      prep_time_minutes: 30,
      prep_capacity_per_window: 10,
      orders_in_window: 0,
      opening_hours: weekdays(1, 6, "09:00", "20:00"),
      stock: { [CHOCOLATE]: 10, [VINO]: 4 },
    },
    {
      id: "sloc_norte",
      name: "Punto Norte",
      latitude: -34.5627,
      longitude: -58.4563,
      prep_time_minutes: 30,
      prep_capacity_per_window: 10,
      orders_in_window: 0,
      opening_hours: weekdays(0, 6, "10:00", "21:00"),
      stock: { [CHOCOLATE]: 5 },
    },
    {
      id: "sloc_sur",
      name: "Punto Sur",
      latitude: -34.6448,
      longitude: -58.3796,
      prep_time_minutes: 30,
      prep_capacity_per_window: 10,
      orders_in_window: 0,
      opening_hours: weekdays(1, 5, "09:00", "18:00"),
      stock: { [CHOCOLATE]: 0, [VINO]: 10 },
    },
  ]
}

export function buildRate(): RateConfig {
  return {
    currency_code: "ars",
    base_amount: 1500,
    per_km_amount: 400,
    split_surcharge_amount: 1000,
    max_distance_km: 25,
    road_factor: 1.3,
    average_speed_kmh: 25,
    demand_threshold: 0.8,
    demand_factor: 1.2,
    round_to: 10,
    surcharges: [
      { label: "Domingo", weekday: 0, factor: 1.3 },
      { label: "Noche", starts_at: "20:00", factor: 1.2 },
      { label: "Feriado", holidays_only: true, factor: 1.4 },
    ],
    holidays: ["2026-12-25"],
  }
}

// Palermo, mas cerca de Punto Norte que de Punto Centro
export const PALERMO = { latitude: -34.5889, longitude: -58.4306 }

// Martes 20 de octubre de 2026
export const TUESDAY = "2026-10-20"
export const SUNDAY = "2026-10-25"
