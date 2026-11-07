import { Delivery, DeliveryStatus } from "./types"

export const STATUS_LABELS: Record<DeliveryStatus, string> = {
  scheduled: "Programado",
  received: "Pedido recibido",
  preparing: "Preparando",
  ready_for_pickup: "Listo para retirar",
  shipped: "Enviado",
  delivered: "Entregado",
  problem: "Problema",
  cancelled: "Cancelado",
}

export const STATUS_COLORS: Record<DeliveryStatus, "grey" | "blue" | "orange" | "purple" | "green" | "red"> = {
  scheduled: "grey",
  received: "blue",
  preparing: "orange",
  ready_for_pickup: "purple",
  shipped: "blue",
  delivered: "green",
  problem: "red",
  cancelled: "grey",
}

/** Siguiente paso del flujo y lo que dice el boton. */
export function nextStep(delivery: Pick<Delivery, "status" | "previous_status">): { to: DeliveryStatus; label: string } | null {
  switch (delivery.status) {
    case "scheduled":
      return { to: "received", label: "Pasar a pedido recibido" }
    case "received":
      return { to: "preparing", label: "Empezar a preparar" }
    case "preparing":
      return { to: "ready_for_pickup", label: "Listo para retirar" }
    case "ready_for_pickup":
      return { to: "shipped", label: "Marcar como enviado" }
    case "shipped":
      return { to: "delivered", label: "Marcar como entregado" }
    case "problem":
      return delivery.previous_status
        ? { to: delivery.previous_status, label: `Resuelto: volver a "${STATUS_LABELS[delivery.previous_status]}"` }
        : null
    default:
      return null
  }
}

export const canCancel = (status: DeliveryStatus) => !["delivered", "cancelled"].includes(status)
export const canReportProblem = (status: DeliveryStatus) =>
  ["scheduled", "received", "preparing", "ready_for_pickup", "shipped"].includes(status)

export const money = (amount: number | string | null, currency: string) =>
  amount === null
    ? "—"
    : new Intl.NumberFormat("es-AR", {
        style: "currency",
        currency: currency.toUpperCase(),
        maximumFractionDigits: currency.toLowerCase() === "ars" ? 0 : 2,
      }).format(Number(amount))

export const addressLine = (a: Delivery["address"]) =>
  [a.address_1, a.city, a.province, a.postal_code].filter(Boolean).join(", ")

export const mapsUrl = (a: Delivery["address"]) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addressLine(a))}`

export const windowText = (d: Pick<Delivery, "scheduled_date" | "window_starts_at" | "window_ends_at">) => {
  const [y, m, day] = d.scheduled_date.split("-")
  const date = `${day}/${m}/${y}`
  return d.window_starts_at === "00:00" && d.window_ends_at === "23:59"
    ? `${date}, sin franja`
    : `${date}, ${d.window_starts_at} a ${d.window_ends_at}`
}

/** Cajas con su contenido, y productos sueltos aparte. */
export function groupItems(lines: Delivery["items"]["lines"]) {
  const boxes = new Map<string, Delivery["items"]["lines"]>()
  const singles: Delivery["items"]["lines"] = []
  for (const line of lines) {
    if (line.box_id) {
      boxes.set(line.box_id, [...(boxes.get(line.box_id) ?? []), line])
    } else {
      singles.push(line)
    }
  }
  return {
    boxes: [...boxes.values()].map((members) => ({
      box: members.find((m) => m.role === "box"),
      contents: members.filter((m) => m.role !== "box"),
    })),
    singles,
  }
}
