"use server"

import { sdk } from "@lib/config"
import { clientIpHeaders } from "@lib/util/client-ip"

export type ChispaMessage = { role: "user" | "assistant"; content: string }
export type ChispaProduct = { handle: string; title: string; price: number }
export type ChispaResult = { reply: string; products: ChispaProduct[] } | { error: string }

/** Le pregunta algo a Chispa. Devuelve el error como dato: los errores lanzados no llegan con su mensaje a la pantalla. */
export async function askChispa(messages: ChispaMessage[]): Promise<ChispaResult> {
  try {
    return await sdk.client.fetch<{ reply: string; products: ChispaProduct[] }>("/store/gifting/chat", {
      method: "POST",
      body: { messages: messages.slice(-12).map((m) => ({ role: m.role, content: m.content.slice(0, 1500) })) },
      headers: await clientIpHeaders(),
      cache: "no-store",
    })
  } catch (error) {
    const status = (error as { status?: number }).status
    if (status === 429) {
      return { error: "Escribiste muchos mensajes seguidos. Esperá un momento y seguimos." }
    }
    if (status === 503) {
      return { error: "Chispa no está disponible ahora. Podés usar el asistente de regalos." }
    }
    return { error: "No pude responderte ahora. Probá de nuevo en un momento." }
  }
}
