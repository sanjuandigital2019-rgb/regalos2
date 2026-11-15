import {
  ADVICE_SCHEMA,
  ADVICE_SYSTEM,
  AdviceAnswers,
  AdviceCandidate,
  AdvicePick,
  buildAdvicePrompt,
  sanitizePicks,
} from "../modules/gifting/advice"
import { llmComplete } from "./llm"

// Si alguien actualiza la página, no se vuelve a pagar por la misma consulta
const memo = new Map<string, { at: number; picks: AdvicePick[] }>()
const MEMO_MS = 10 * 60_000

/** De los regalos que ya cumplen, la IA elige los mejores y explica por qué. */
export async function adviseGifts(answers: AdviceAnswers, candidates: AdviceCandidate[]): Promise<AdvicePick[]> {
  const prompt = buildAdvicePrompt(answers, candidates)
  const hit = memo.get(prompt)
  if (hit && Date.now() - hit.at < MEMO_MS) {
    return hit.picks
  }

  const result = await llmComplete({
    system: ADVICE_SYSTEM,
    messages: [{ role: "user", content: prompt }],
    maxTokens: 1200,
    json: { schema: ADVICE_SCHEMA as unknown as Record<string, unknown> },
  })
  if (result.refused) {
    return []
  }
  let parsed: unknown = null
  try {
    parsed = JSON.parse(result.text)
  } catch {
    // DeepSeek devuelve el texto en blanco si el JSON salió mal: se muestra sin consejo
    return []
  }
  const picks = sanitizePicks(parsed, candidates)

  if (memo.size > 200) memo.clear()
  memo.set(prompt, { at: Date.now(), picks })
  return picks
}
