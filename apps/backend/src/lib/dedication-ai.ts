import Anthropic from "@anthropic-ai/sdk"
import { MedusaError } from "@medusajs/framework/utils"
import {
  buildDedicationPrompt,
  cleanDedication,
  DEDICATION_SYSTEM,
  DedicationRequest,
  MIN_LENGTH,
} from "../modules/gifting/dedication"

/**
 * Modelo que escribe las dedicatorias. Por defecto Claude Opus 5.5; para gastar
 * menos se puede poner DEDICATION_MODEL=claude-haiku-5-5 (unas 40 veces mas barato).
 */
const model = () => process.env.DEDICATION_MODEL || "claude-opus-5-5"

export const dedicationsEnabled = () => Boolean(process.env.ANTHROPIC_API_KEY)

let client: Anthropic | null = null
const getClient = () => (client ??= new Anthropic({ timeout: 25_000, maxRetries: 1 }))

/** Los modelos grandes pueden negarse por seguridad; se deja que otro modelo continue. */
const supportsServerFallback = (name: string) => /^(claude-opus-5|claude-fable|claude-sonnet-5-5)/.test(name)

export async function writeDedication(request: DedicationRequest): Promise<string> {
  const name = model()
  let response
  try {
    response = await getClient().beta.messages.create({
      model: name,
      max_tokens: 1500,
      system: DEDICATION_SYSTEM,
      // Una dedicatoria no necesita razonar a fondo: esfuerzo bajo, rapido y barato
      output_config: { effort: "low" },
      messages: [{ role: "user", content: buildDedicationPrompt(request) }],
      ...(supportsServerFallback(name)
        ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
        : {}),
    })
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Hay mucha demanda en este momento. Probá de nuevo en un minuto.")
    }
    throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, "No pudimos escribir la dedicatoria ahora.")
  }

  if (response.stop_reason === "refusal") {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "No pudimos escribir una dedicatoria con eso. Probá contándolo de otra forma.")
  }
  const text = response.content
    .filter((block): block is Anthropic.Beta.BetaTextBlock => block.type === "text")
    .map((block) => block.text)
    .join("\n")
  const message = cleanDedication(text, request.max_length)
  if (message.length < MIN_LENGTH / 2) {
    throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, "No pudimos escribir la dedicatoria ahora.")
  }
  return message
}
