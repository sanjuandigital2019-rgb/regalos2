import { sdk } from "@lib/config"
import { clientIpHeaders } from "@lib/util/client-ip"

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
  if (!candidates.length) {
    return []
  }
  try {
    const { picks } = await sdk.client.fetch<{ picks: { handle: string; reason: string }[] }>(
      "/store/gifting/advice",
      {
        method: "POST",
        body: { answers, candidates: candidates.slice(0, 12) },
        headers: await clientIpHeaders(),
        cache: "no-store",
      }
    )
    return picks
  } catch {
    return []
  }
}
