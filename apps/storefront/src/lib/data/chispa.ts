"use server"

import { chatWithChispa } from "@server/ai/chat"
import { allowChatCall } from "@server/ai/limits"
import { db } from "@server/db"
import { clientIp } from "@server/http/client-ip"
import { dedicationsEnabled } from "@server/lib/dedication-ai"
import { StoreChat } from "@server/validators/gifting"

export type ChispaMessage = { role: "user" | "assistant"; content: string }
export type ChispaProduct = { handle: string; title: string; price: number }
export type ChispaResult = { reply: string; products: ChispaProduct[] } | { error: string }

/** Le pregunta algo a Chispa. Devuelve el error como dato: los errores lanzados no llegan con su mensaje a la pantalla. */
export async function askChispa(messages: ChispaMessage[]): Promise<ChispaResult> {
  if (!dedicationsEnabled()) {
    return { error: "Chispa no está disponible ahora. Podés usar el asistente de regalos." }
  }
  const parsed = StoreChat.safeParse({
    messages: (Array.isArray(messages) ? messages : [])
      .slice(-12)
      .map((m) => ({ role: m?.role, content: String(m?.content ?? "").slice(0, 1500) })),
  })
  if (!parsed.success) {
    return { error: "No entendí el mensaje. Probá escribirlo de nuevo." }
  }
  try {
    if (!(await allowChatCall(db(), await clientIp()))) {
      return { error: "Escribiste muchos mensajes seguidos. Esperá un momento y seguimos." }
    }
    return await chatWithChispa(db(), parsed.data.messages)
  } catch (error) {
    console.error("Chispa no pudo responder:", (error as Error).message)
    return { error: "No pude responderte ahora. Probá de nuevo en un momento." }
  }
}
