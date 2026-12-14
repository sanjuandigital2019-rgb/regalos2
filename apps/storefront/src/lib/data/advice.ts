"use server"

import { allowAiCall } from "@server/ai/limits"
import { db } from "@server/db"
import { clientIp } from "@server/http/client-ip"
import { adviseGifts } from "@server/lib/advice-ai"
import { dedicationsEnabled } from "@server/lib/dedication-ai"
import { StoreAdvice } from "@server/validators/gifting"

export type AdviceAnswers = {
  para?: string
  ocasion?: string
  intencion?: string
  genero?: string
  gustos: string[]
  presupuesto?: number
}

export type AdviceCandidate = {
  handle: string
  title: string
  description?: string | null
  price: number
}

/** La IA elige hasta 3 de los regalos que ya cumplen y dice por qué. Si no está disponible, da una lista vacía. */
export async function getGiftAdvice(
  answers: AdviceAnswers,
  candidates: AdviceCandidate[]
): Promise<{ handle: string; reason: string }[]> {
  if (!candidates.length || !dedicationsEnabled()) return []
  const parsed = StoreAdvice.safeParse({ answers, candidates: candidates.slice(0, 12) })
  if (!parsed.success) return []
  try {
    if (!(await allowAiCall(db(), await clientIp()))) return []
    return await adviseGifts(parsed.data.answers, parsed.data.candidates)
  } catch {
    return []
  }
}
