import Anthropic from "@anthropic-ai/sdk"
import { MedusaError } from "@medusajs/framework/utils"
import {
  ADVICE_SCHEMA,
  ADVICE_SYSTEM,
  AdviceAnswers,
  AdviceCandidate,
  AdvicePick,
  buildAdvicePrompt,
  sanitizePicks,
} from "../modules/gifting/advice"

/** Mismo modelo que las dedicatorias (DEDICATION_MODEL). */
const model = () => process.env.DEDICATION_MODEL || "claude-opus-5-5"
const supportsServerFallback = (name: string) => /^(claude-opus-5|claude-fable|claude-sonnet-5-5)/.test(name)

let client: Anthropic | null = null
const getClient = () => (client ??= new Anthropic({ timeout: 30_000, maxRetries: 1 }))

// Si alguien actualiza la pagina, no se vuelve a pagar por la misma consulta
const memo = new Map<string, { at: number; picks: AdvicePick[] }>()
const MEMO_MS = 10 * 60_000

export async function adviseGifts(answers: AdviceAnswers, candidates: AdviceCandidate[]): Promise<AdvicePick[]> {
  const prompt = buildAdvicePrompt(answers, candidates)
  const name = model()
  const key = `${name}:${prompt}`
  const hit = memo.get(key)
  if (hit && Date.now() - hit.at < MEMO_MS) {
    return hit.picks
  }

  let response
  try {
    response = await getClient().beta.messages.create({
      model: name,
      max_tokens: 2000,
      system: ADVICE_SYSTEM,
      output_config: { effort: "low", format: { type: "json_schema", schema: ADVICE_SCHEMA as unknown as Record<string, unknown> } },
      messages: [{ role: "user", content: prompt }],
      ...(supportsServerFallback(name)
        ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
        : {}),
    })
  } catch {
    throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, "No pudimos armar el consejo ahora.")
  }

  if (response.stop_reason === "refusal") {
    return []
  }
  const text = response.content
    .filter((block): block is Anthropic.Beta.BetaTextBlock => block.type === "text")
    .map((block) => block.text)
    .join("")
  let parsed: unknown = null
  try {
    parsed = JSON.parse(text)
  } catch {
    return []
  }
  const picks = sanitizePicks(parsed, candidates)

  if (memo.size > 200) memo.clear()
  memo.set(key, { at: Date.now(), picks })
  return picks
}
