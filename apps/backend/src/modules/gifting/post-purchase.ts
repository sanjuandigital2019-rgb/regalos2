/** Mails después de la compra: el aviso de entrega, el agradecimiento a las 24 horas y la bienvenida. */

export const THANKS_AFTER_MS = 24 * 60 * 60 * 1000
/** Si por algún motivo no salió, no se manda un agradecimiento viejo de un pedido de hace semanas. */
export const THANKS_GIVE_UP_MS = 7 * 24 * 60 * 60 * 1000

export type OrderForThanks = {
  id: string
  email?: string | null
  status?: string | null
  created_at: string | Date
  metadata?: Record<string, unknown> | null
}

/** true si ya pasaron 24 horas, no pasó la ventana, no se mandó antes, tiene email y no está cancelado. */
export function isDueForThanks(order: OrderForThanks, now: number): boolean {
  if (!order.email || order.status === "canceled") {
    return false
  }
  if (order.metadata?.thanks_sent_at) {
    return false
  }
  const age = now - new Date(order.created_at).getTime()
  return age >= THANKS_AFTER_MS && age <= THANKS_GIVE_UP_MS
}

/** El regalo llegó solo cuando todas las entregas del pedido terminaron (un pedido dividido tiene dos). */
export function orderFullyDelivered(deliveries: { status: string }[]): boolean {
  const live = deliveries.filter((d) => d.status !== "cancelled")
  return live.length > 0 && live.every((d) => d.status === "delivered")
}
