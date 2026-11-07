import { Coordinates } from "./geo"

export type OpeningInterval = {
  /** 0 = domingo ... 6 = sabado */
  weekday: number
  opens_at: string
  closes_at: string
}

/** Punto aliado tal como lo ve el motor al momento de cotizar. */
export type PointCandidate = Coordinates & {
  /** id de la stock location de Medusa */
  id: string
  name: string
  is_active?: boolean
  prep_time_minutes: number
  prep_capacity_per_window: number
  /** Pedidos ya asignados a ese punto en la misma fecha y franja */
  orders_in_window: number
  opening_hours: OpeningInterval[]
  /** Disponible por item (id de inventory item o de variante) */
  stock: Record<string, number>
}

export type RequestedItem = {
  id: string
  quantity: number
}

export type DeliveryRequest = {
  items: RequestedItem[]
  destination: Coordinates
  /** Fecha local de entrega "YYYY-MM-DD" */
  date: string
  /** Franja local de entrega */
  window: { starts_at: string; ends_at: string }
  /** Momento actual en hora local, para no ofrecer lo imposible hoy */
  now?: { date: string; time: string }
}

export type RateSurchargeConfig = {
  label: string
  weekday?: number | null
  holidays_only?: boolean
  starts_at?: string | null
  ends_at?: string | null
  factor: number
}

export type RateConfig = {
  currency_code: string
  base_amount: number
  per_km_amount: number
  split_surcharge_amount: number
  max_distance_km: number
  road_factor: number
  average_speed_kmh: number
  demand_threshold: number
  demand_factor: number
  round_to: number
  surcharges: RateSurchargeConfig[]
  /** Fechas "YYYY-MM-DD" de feriados */
  holidays: string[]
}

export type RejectionReason =
  | "inactive"
  | "out_of_range"
  | "closed"
  | "no_capacity"
  | "missing_stock"

export type PointRejection = {
  point_id: string
  name: string
  reasons: RejectionReason[]
  missing?: { id: string; needed: number; available: number }[]
}

export type Assignment = {
  point_id: string
  name: string
  items: RequestedItem[]
  distance_km: number
  travel_minutes: number
  /** Tramo en que la mensajeria puede retirar en el punto (hora local) */
  pickup_from: string
  pickup_until: string
  /** Ocupacion de la franja en el punto, contando este pedido (0 a 1+) */
  load_ratio: number
}

export type AllocationFailure =
  | "past_date"
  | "invalid_request"
  | "no_point_available"
  | "no_stock"

export type AllocationResult =
  | {
      ok: true
      split: boolean
      assignments: Assignment[]
      rejections: PointRejection[]
    }
  | {
      ok: false
      reason: AllocationFailure
      rejections: PointRejection[]
    }

export type Quote = {
  currency_code: string
  distance_km: number
  base_amount: number
  distance_amount: number
  slot_factor: number
  slot_label: string | null
  demand_factor: number
  split_surcharge_amount: number
  total: number
}
