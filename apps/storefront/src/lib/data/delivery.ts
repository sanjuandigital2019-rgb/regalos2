"use server"

import { revalidateTag } from "next/cache"

import { getAuthHeaders, getCacheTag, getCartId } from "./cookies"

export type DeliveryWindowChoice = { starts_at: string; ends_at: string }

export type DeliveryQuote = {
  amount: number
  currency_code: string
  distance_km: number
  date: string
  window: DeliveryWindowChoice
  asap: boolean
  slot_label: string | null
  formatted_address: string | null
}

export type DeliveryProblem = {
  code: string
  message: string
  next_available: { date: string; window: DeliveryWindowChoice; total: number } | null
}

const BACKEND_URL = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL || "http://localhost:9000"
const GENERIC = "No pudimos calcular el envío. Probá de nuevo en un rato."

/**
 * Calcula el envio del carrito con la direccion, el dia y la franja guardados y
 * lo deja puesto. Devuelve el resultado como dato (el motivo, si no se puede),
 * porque los errores lanzados no llegan con su mensaje a la pantalla.
 */
export async function quoteCartDelivery(): Promise<{ delivery: DeliveryQuote | null; problem: DeliveryProblem | null }> {
  const cartId = await getCartId()
  if (!cartId) {
    return { delivery: null, problem: { code: "no_cart", message: "No encontramos tu carrito.", next_available: null } }
  }
  try {
    const response = await fetch(`${BACKEND_URL}/store/carts/${cartId}/delivery`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY ?? "",
        ...(await getAuthHeaders()),
      },
      body: "{}",
      cache: "no-store",
    })
    const body = (await response.json().catch(() => ({}))) as {
      delivery?: DeliveryQuote
      code?: string
      message?: string
      next_available?: DeliveryProblem["next_available"]
    }
    revalidateTag(await getCacheTag("carts"))
    if (response.ok && body.delivery) {
      return { delivery: body.delivery, problem: null }
    }
    return {
      delivery: null,
      problem: {
        code: body.code ?? "error",
        message: response.status < 500 && body.message ? body.message : GENERIC,
        next_available: body.next_available ?? null,
      },
    }
  } catch {
    return { delivery: null, problem: { code: "error", message: GENERIC, next_available: null } }
  }
}
