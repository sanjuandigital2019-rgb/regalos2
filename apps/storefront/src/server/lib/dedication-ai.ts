import { AppError } from "../errors"
import {
  buildDedicationPrompt,
  cleanDedication,
  DEDICATION_SYSTEM,
  DedicationRequest,
  MIN_LENGTH,
} from "../domain/gifting/dedication"
import { aiEnabled, llmComplete } from "./llm"

export const dedicationsEnabled = aiEnabled

/** Escribe una dedicatoria con la IA configurada (DeepSeek o Claude). */
export async function writeDedication(request: DedicationRequest): Promise<string> {
  const result = await llmComplete({
    system: DEDICATION_SYSTEM,
    messages: [{ role: "user", content: buildDedicationPrompt(request) }],
    maxTokens: 600,
  })
  if (result.refused) {
    throw new AppError(
      AppError.Types.INVALID_DATA,
      "No pudimos escribir una dedicatoria con eso. Probá contándolo de otra forma."
    )
  }
  const message = cleanDedication(result.text, request.max_length)
  if (message.length < MIN_LENGTH / 2) {
    throw new AppError(AppError.Types.UNEXPECTED_STATE, "No pudimos escribir la dedicatoria ahora.")
  }
  return message
}
