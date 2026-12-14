/** Lo que ve quien recibe el regalo al escanear el QR: la dedicatoria y el contenido, sin precios. */
export type GiftViewOrder = {
  id: string
  items?: {
    title: string
    product_title?: string | null
    product_handle?: string | null
    thumbnail?: string | null
    quantity?: number | string | null
    detail?: { quantity?: number | string | null } | null
    metadata?: Record<string, unknown> | null
  }[]
}

export type GiftView = {
  message: string | null
  box: { title: string } | null
  items: { title: string; quantity: number; thumbnail: string | null; handle: string | null }[]
}

export function buildGiftView(order: GiftViewOrder): GiftView {
  let message: string | null = null
  let box: GiftView["box"] = null
  const items: GiftView["items"] = []

  for (const item of order.items ?? []) {
    const meta = item.metadata ?? {}
    const role = (meta.gift_box_role as string | undefined) ?? "single"
    const text = typeof meta.gift_message === "string" ? meta.gift_message.trim() : ""
    if (text && !message) {
      message = text
    }
    const title = item.product_title ?? item.title
    if (role === "box") {
      box = box ?? { title }
      continue
    }
    // La tarjeta lleva el mensaje; no se lista como regalo
    if (role === "card") {
      continue
    }
    items.push({
      title,
      quantity: Number(item.quantity ?? item.detail?.quantity ?? 1),
      thumbnail: item.thumbnail ?? null,
      handle: item.product_handle ?? null,
    })
  }

  return { message, box, items }
}
