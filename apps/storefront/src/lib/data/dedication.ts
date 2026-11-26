"use server"

import { sdk } from "@lib/config"
import { clientIpHeaders } from "@lib/util/client-ip"

export type DedicationTone = "carinoso" | "divertido" | "emotivo" | "formal"

export type DedicationResult = { message: string } | { error: string }

/** Si la tienda puede escribir dedicatorias con IA (hay clave configurada en el backend). */
export async function getDedicationEnabled(): Promise<boolean> {
  try {
    const { enabled } = await sdk.client.fetch<{ enabled: boolean }>("/store/gifting/dedication", {
      cache: "no-store",
    })
    return enabled
  } catch {
    return false
  }
}

/** Pide una dedicatoria. Devuelve el error como dato: los errores lanzados no llegan con su mensaje a la pantalla. */
export async function suggestDedication(input: {
  tone: DedicationTone
  about: string
  items: string[]
  /** Lo que ya escribio el cliente: si viene, la IA lo mejora */
  draft?: string
  max_length: number
}): Promise<DedicationResult> {
  try {
    const { message } = await sdk.client.fetch<{ message: string }>("/store/gifting/dedication", {
      method: "POST",
      body: {
        tone: input.tone,
        about: input.about.trim() || null,
        items: input.items.slice(0, 12),
        draft: input.draft?.trim().slice(0, 300) || null,
        max_length: Math.min(300, Math.max(60, input.max_length)),
      },
      headers: await clientIpHeaders(),
      cache: "no-store",
    })
    return { message }
  } catch (error) {
    const status = (error as { status?: number }).status
    const detail = (error as { message?: string }).message
    if (status === 429) {
      return { error: "Pediste varias dedicatorias seguidas. Esperá un momento y probá de nuevo." }
    }
    if (status === 503) {
      return { error: "Las dedicatorias con IA no están disponibles ahora. Podés escribirla vos." }
    }
    return { error: detail && status && status < 500 ? detail : "No pudimos escribir la dedicatoria. Probá de nuevo." }
  }
}
