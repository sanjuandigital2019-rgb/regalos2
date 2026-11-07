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
  shipping_methods?: { amount: number | string }[] | null
  items?: {
    title: string
    product_title?: string | null
    quantity?: number | string | null
    detail?: { quantity?: number | string | null } | null
    metadata?: Record<string, unknown> | null
  }[]
}

export type PickupLocation = { id: string; name: string; address?: string | null }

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
 * Arma los datos de la entrega de un pedido. Hasta que el cliente elija fecha
 * y franja en el checkout, la entrega queda "para hoy, sin franja" (todo el dia).
 */
export function buildDeliveryFromOrder(order: OrderForDelivery, location: PickupLocation, today: string) {
  const a = order.shipping_address
  const meta = order.metadata ?? {}
  const window = (meta.delivery_window ?? {}) as { starts_at?: string; ends_at?: string }
  const date = text(meta.delivery_date) ?? today
  const scheduled = date > today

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
    special_instructions: text(meta.delivery_instructions),
    currency_code: order.currency_code,
    estimated_cost: Number(order.shipping_methods?.[0]?.amount ?? 0),
  }
}
