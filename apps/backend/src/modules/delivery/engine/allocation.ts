import { roadDistanceKm } from "./geo"
import { compareDates, fromMinutes, toMinutes, weekdayOf } from "./time"
import {
  AllocationResult,
  Assignment,
  DeliveryRequest,
  PointCandidate,
  PointRejection,
  RateConfig,
  RejectionReason,
  RequestedItem,
} from "./types"

export type AllocationOptions = {
  /** Permite dividir el pedido entre dos puntos si ninguno tiene todo */
  allowSplit?: boolean
}

type Evaluation = {
  point: PointCandidate
  distanceKm: number
  travelMinutes: number
  pickup: { from: number; until: number } | null
  loadRatio: number
  reasons: RejectionReason[]
  missing: { id: string; needed: number; available: number }[]
}

function aggregateItems(items: RequestedItem[]): Map<string, number> {
  const needed = new Map<string, number>()
  for (const item of items) {
    needed.set(item.id, (needed.get(item.id) ?? 0) + item.quantity)
  }
  return needed
}

function isValidRequest(request: DeliveryRequest): boolean {
  if (!request.items.length) {
    return false
  }
  if (request.items.some((i) => !Number.isInteger(i.quantity) || i.quantity <= 0)) {
    return false
  }
  try {
    weekdayOf(request.date)
    return toMinutes(request.window.starts_at) < toMinutes(request.window.ends_at)
  } catch {
    return false
  }
}

/**
 * Tramo en que la mensajeria puede retirar en el punto para llegar dentro de
 * la franja: despues de abrir y preparar, antes de cerrar, y con tiempo de viaje.
 */
function pickupSlot(
  point: PointCandidate,
  request: DeliveryRequest,
  travelMinutes: number
): { from: number; until: number } | null {
  const weekday = weekdayOf(request.date)
  const windowStart = toMinutes(request.window.starts_at)
  const windowEnd = toMinutes(request.window.ends_at)
  const earliestToday =
    request.now && request.now.date === request.date
      ? toMinutes(request.now.time) + point.prep_time_minutes
      : -Infinity

  let best: { from: number; until: number } | null = null
  for (const interval of point.opening_hours) {
    if (interval.weekday !== weekday) {
      continue
    }
    const from = Math.max(
      toMinutes(interval.opens_at) + point.prep_time_minutes,
      windowStart - travelMinutes,
      earliestToday
    )
    const until = Math.min(toMinutes(interval.closes_at), windowEnd - travelMinutes)
    if (from <= until && (!best || from < best.from)) {
      best = { from, until }
    }
  }
  return best
}

function evaluatePoint(
  point: PointCandidate,
  request: DeliveryRequest,
  needed: Map<string, number>,
  rate: RateConfig
): Evaluation {
  const reasons: RejectionReason[] = []
  const distanceKm = roadDistanceKm(point, request.destination, rate.road_factor)
  const travelMinutes = Math.ceil((distanceKm / rate.average_speed_kmh) * 60)
  const capacity = Math.max(point.prep_capacity_per_window, 0)
  const loadRatio = capacity > 0 ? (point.orders_in_window + 1) / capacity : Infinity

  if (point.is_active === false) {
    reasons.push("inactive")
  }
  if (distanceKm > rate.max_distance_km) {
    reasons.push("out_of_range")
  }
  const pickup = pickupSlot(point, request, travelMinutes)
  if (!pickup) {
    reasons.push("closed")
  }
  if (point.orders_in_window >= capacity) {
    reasons.push("no_capacity")
  }

  const missing: Evaluation["missing"] = []
  for (const [id, quantity] of needed) {
    const available = point.stock[id] ?? 0
    if (available < quantity) {
      missing.push({ id, needed: quantity, available })
    }
  }
  if (missing.length) {
    reasons.push("missing_stock")
  }

  return { point, distanceKm, travelMinutes, pickup, loadRatio, reasons, missing }
}

function isOperational(e: Evaluation): boolean {
  return e.reasons.every((r) => r === "missing_stock")
}

function byProximity(a: Evaluation, b: Evaluation): number {
  return (
    a.distanceKm - b.distanceKm ||
    a.loadRatio - b.loadRatio ||
    a.point.id.localeCompare(b.point.id)
  )
}

function toAssignment(e: Evaluation, items: RequestedItem[]): Assignment {
  return {
    point_id: e.point.id,
    name: e.point.name,
    items,
    distance_km: e.distanceKm,
    travel_minutes: e.travelMinutes,
    pickup_from: fromMinutes(e.pickup!.from),
    pickup_until: fromMinutes(e.pickup!.until),
    load_ratio: Math.round(e.loadRatio * 100) / 100,
  }
}

function toRejections(evaluations: Evaluation[]): PointRejection[] {
  return evaluations
    .filter((e) => e.reasons.length)
    .map((e) => ({
      point_id: e.point.id,
      name: e.point.name,
      reasons: e.reasons,
      ...(e.missing.length ? { missing: e.missing } : {}),
    }))
}

/** Reparte el pedido entre dos puntos: el mas cercano aporta todo lo que puede. */
function splitBetween(
  first: Evaluation,
  second: Evaluation,
  needed: Map<string, number>
): [RequestedItem[], RequestedItem[]] | null {
  const fromFirst: RequestedItem[] = []
  const fromSecond: RequestedItem[] = []
  for (const [id, quantity] of needed) {
    const taken = Math.min(quantity, first.point.stock[id] ?? 0)
    const rest = quantity - taken
    if (rest > (second.point.stock[id] ?? 0)) {
      return null
    }
    if (taken > 0) {
      fromFirst.push({ id, quantity: taken })
    }
    if (rest > 0) {
      fromSecond.push({ id, quantity: rest })
    }
  }
  return fromFirst.length && fromSecond.length ? [fromFirst, fromSecond] : null
}

/**
 * Elige desde que punto aliado se despacha un pedido.
 *
 * 1. Descarta puntos inactivos, fuera de rango, cerrados para la franja o sin
 *    capacidad de preparacion.
 * 2. Entre los que tienen todo el stock, elige el mas cercano.
 * 3. Si ninguno tiene todo y se permite, divide entre los dos puntos mas
 *    convenientes.
 */
export function allocate(
  points: PointCandidate[],
  request: DeliveryRequest,
  rate: RateConfig,
  options: AllocationOptions = {}
): AllocationResult {
  if (!isValidRequest(request)) {
    return { ok: false, reason: "invalid_request", rejections: [] }
  }
  if (request.now && compareDates(request.date, request.now.date) < 0) {
    return { ok: false, reason: "past_date", rejections: [] }
  }

  const needed = aggregateItems(request.items)
  const evaluations = points.map((p) => evaluatePoint(p, request, needed, rate))
  const rejections = toRejections(evaluations)
  const operational = evaluations.filter(isOperational).sort(byProximity)

  const complete = operational.find((e) => !e.missing.length)
  if (complete) {
    const items = [...needed].map(([id, quantity]) => ({ id, quantity }))
    return {
      ok: true,
      split: false,
      assignments: [toAssignment(complete, items)],
      rejections,
    }
  }

  if (!operational.length) {
    return { ok: false, reason: "no_point_available", rejections }
  }

  if (options.allowSplit) {
    let best: { pair: [Evaluation, Evaluation]; items: [RequestedItem[], RequestedItem[]] } | null =
      null
    for (let i = 0; i < operational.length; i++) {
      for (let j = i + 1; j < operational.length; j++) {
        const pair: [Evaluation, Evaluation] = [operational[i], operational[j]]
        const items = splitBetween(pair[0], pair[1], needed)
        if (!items) {
          continue
        }
        const total = pair[0].distanceKm + pair[1].distanceKm
        const bestTotal = best ? best.pair[0].distanceKm + best.pair[1].distanceKm : Infinity
        if (total < bestTotal) {
          best = { pair, items }
        }
      }
    }
    if (best) {
      return {
        ok: true,
        split: true,
        assignments: [
          toAssignment(best.pair[0], best.items[0]),
          toAssignment(best.pair[1], best.items[1]),
        ],
        rejections,
      }
    }
  }

  return { ok: false, reason: "no_stock", rejections }
}
