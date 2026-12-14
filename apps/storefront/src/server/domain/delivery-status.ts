/**
 * Estados de una entrega. El Guardian los cambia desde su panel y el cliente
 * recibe un aviso en cada paso.
 */
export const DeliveryStatus = {
  SCHEDULED: "scheduled", // Programado: regalo pagado para una fecha futura
  RECEIVED: "received", // Pedido recibido
  PREPARING: "preparing", // Preparando
  READY_FOR_PICKUP: "ready_for_pickup", // Listo para retirar
  SHIPPED: "shipped", // Enviado
  DELIVERED: "delivered", // Entregado
  PROBLEM: "problem", // Problema
  CANCELLED: "cancelled", // Cancelado
} as const

export type DeliveryStatus = (typeof DeliveryStatus)[keyof typeof DeliveryStatus]

export const DELIVERY_STATUS_LABELS: Record<DeliveryStatus, string> = {
  scheduled: "Programado",
  received: "Pedido recibido",
  preparing: "Preparando",
  ready_for_pickup: "Listo para retirar",
  shipped: "Enviado",
  delivered: "Entregado",
  problem: "Problema",
  cancelled: "Cancelado",
}

const FORWARD: Record<DeliveryStatus, DeliveryStatus[]> = {
  scheduled: ["received"],
  received: ["preparing"],
  preparing: ["ready_for_pickup"],
  ready_for_pickup: ["shipped"],
  shipped: ["delivered"],
  delivered: [],
  problem: [],
  cancelled: [],
}

const CAN_FAIL: DeliveryStatus[] = [
  "scheduled",
  "received",
  "preparing",
  "ready_for_pickup",
  "shipped",
]

/**
 * Indica si una entrega puede pasar de `from` a `to`.
 * Cualquier estado activo puede derivar en Problema o Cancelado; desde Problema
 * solo se vuelve al estado en que estaba (`previous`) o se cancela.
 */
export function canTransition(
  from: DeliveryStatus,
  to: DeliveryStatus,
  previous?: DeliveryStatus | null
): boolean {
  if (from === to) {
    return false
  }
  if (from === "problem") {
    return to === "cancelled" || (!!previous && to === previous)
  }
  if (to === "problem" || to === "cancelled") {
    return CAN_FAIL.includes(from)
  }
  return FORWARD[from].includes(to)
}

export type StatusChangeInput = {
  from: DeliveryStatus
  to: DeliveryStatus
  previous?: DeliveryStatus | null
  problem_reason?: string | null
  carrier_name?: string | null
}

/** Valida un cambio de estado; devuelve el mensaje para el Guardian o null si es valido. */
export function statusChangeError(input: StatusChangeInput): string | null {
  if (!canTransition(input.from, input.to, input.previous)) {
    return `No se puede pasar de "${DELIVERY_STATUS_LABELS[input.from]}" a "${DELIVERY_STATUS_LABELS[input.to]}".`
  }
  if (input.to === "problem" && !input.problem_reason?.trim()) {
    return "Contá qué problema hubo para marcar la entrega con problema."
  }
  if (input.to === "shipped" && !input.carrier_name?.trim()) {
    return "Cargá la mensajería antes de marcar la entrega como enviada."
  }
  return null
}
