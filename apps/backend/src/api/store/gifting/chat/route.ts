import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { allowChatCall } from "../../../../lib/ai-limits"
import { chatWithChispa } from "../../../../lib/chat-ai"
import { dedicationsEnabled } from "../../../../lib/dedication-ai"
import { StoreChatType } from "../validators"

/** POST /store/gifting/chat: Chispa responde preguntas sobre la tienda y ayuda a elegir. */
export async function POST(req: MedusaRequest<StoreChatType>, res: MedusaResponse) {
  if (!dedicationsEnabled()) {
    return res.status(503).json({ message: "El chat no está disponible." })
  }
  if (!(await allowChatCall(req))) {
    return res.status(429).json({ message: "Escribiste muchos mensajes seguidos. Esperá un momento y seguimos." })
  }
  const reply = await chatWithChispa(req.scope, req.validatedBody.messages)
  res.setHeader("Cache-Control", "no-store")
  res.json(reply)
}
