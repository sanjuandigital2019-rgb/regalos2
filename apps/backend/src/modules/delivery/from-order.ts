import { readQuote } from "../../lib/delivery-quote-token"
import { roadDistanceKm } from "./engine/geo"

/** Datos del pedido que hacen falta para armar la ficha de entrega. */
export type OrderForDelivery = {
  id: string
  display_id: number | null
  currency_code: string
  email?: string | null
  metadata?: Record<string, unknown> | null
  shipping_address?: {
    first_name?: string | null
    last_name?: string | null
    address_1?: string | null
    address_2?: string | null
    city?: string | null
    province?: string | null
    postal_code?: string | null
    country_code?: string | null
    phone?: string | null
  } | null
  shipping_methods?: { amount: number | string; data?: Record<string, unknown> | null }[] | null
  items?: {
    title: string
    product_title?: string | null
    quantity?: number | string | null
    detail?: { quantity?: number | string | null } | null
    metadata?: Record<string, unknown> | null
  }[]
}

export type PickupLocation = {
  id: string
  name: string
  address?: string | null
  latitude?: number | null
  longitude?: number | null
}

/** Factor calle / linea recta cuando no hay tarifa a mano (el mismo valor por defecto que la tarifa). */
export const DEFAULT_ROAD_FACTOR = 1.3

/**
 * Coordenadas del destino: las que cotizo el checkout, firmadas dentro del
 * metodo de envio (data.quote). La metadata del pedido no sirve: el cliente
 * puede escribirla. Si la firma no es valida, no hay destino.
 */
export function destinationOf(
  shippingData: Record<string, unknown> | null | undefined,
  read: (token: unknown) => { latitude: number; longitude: number } | null = (t) => readQuote(t, null)
): { latitude: number; longitude: number } | null {
  const quote = read(shippingData?.quote)
  const lat = Number(quote?.latitude)
  const lng = Number(quote?.longitude)
  if (!quote || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return null
  }
  return { latitude: lat, longitude: lng }
}

export type DeliveryItem = {
  title: string
  quantity: number
  role: "box" | "product" | "extra" | "card" | "single"
  box_id: string | null
  message: string | null
}

/** Lo que se prepara: cajas con su contenido, y productos sueltos. */
export function deliveryItemsFor(order: OrderForDelivery): DeliveryItem[] {
  return (order.items ?? []).map((item) => {
    const meta = item.metadata ?? {}
    return {
      title: item.product_title ?? item.title,
      quantity: Number(item.quantity ?? item.detail?.quantity ?? 1),
      role: (meta.gift_box_role as DeliveryItem["role"] | undefined) ?? "single",
      box_id: (meta.gift_box_id as string | undefined) ?? null,
      message: (meta.gift_message as string | undefined) ?? null,
    }
  })
}

const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null)

/**
 * Arma los datos de la entrega de un pedido: el dia y la franja elegidos o, si
 * el cliente pidio "lo antes posible", los primeros posibles que cotizo el
 * checkout. Sin nada de eso, queda "para hoy, sin franja" (todo el dia).
 */
export function buildDeliveryFromOrder(
  order: OrderForDelivery,
  location: PickupLocation,
  today: string,
  roadFactor = DEFAULT_ROAD_FACTOR
) {
  const a = order.shipping_address
  const meta = order.metadata ?? {}
  // Sin dia ni franja elegidos ("lo antes posible"), vale lo que cotizo el checkout
  const quoted = readQuote(order.shipping_methods?.[0]?.data?.quote, null)
  const chosenWindow = meta.delivery_window as { starts_at?: string; ends_at?: string } | null | undefined
  const window = chosenWindow ?? (meta.delivery_date ? {} : quoted?.window ?? {})
  const date = text(meta.delivery_date) ?? (chosenWindow ? null : quoted?.date) ?? today
  const scheduled = date > today
  const destination = destinationOf(order.shipping_methods?.[0]?.data)
  const origin =
    typeof location.latitude === "number" && typeof location.longitude === "number"
      ? { latitude: location.latitude, longitude: location.longitude }
      : null

  const street = [a?.address_1, a?.address_2].filter(Boolean).join(" ")
  return {
    order_id: order.id,
    order_display_id: order.display_id,
    items: { lines: deliveryItemsFor(order) },
    status: scheduled ? ("scheduled" as const) : ("received" as const),
    stock_location_id: location.id,
    pickup_name: location.name,
    pickup_address: location.address ?? null,
    scheduled_date: date,
    window_starts_at: window.starts_at ?? "00:00",
    window_ends_at: window.ends_at ?? "23:59",
    recipient_name: [a?.first_name, a?.last_name].filter(Boolean).join(" ") || order.email || "Sin nombre",
    recipient_phone: a?.phone ?? null,
    address: {
      address_1: street,
      city: a?.city ?? null,
      province: a?.province ?? null,
      postal_code: a?.postal_code ?? null,
      country_code: a?.country_code ?? null,
    },
    latitude: destination?.latitude ?? null,
    longitude: destination?.longitude ?? null,
    distance_km: destination && origin ? roadDistanceKm(origin, destination, roadFactor) : null,
    special_instructions: text(meta.delivery_instructions),
    currency_code: order.currency_code,
    estimated_cost: Number(order.shipping_methods?.[0]?.amount ?? 0),
  }
}
