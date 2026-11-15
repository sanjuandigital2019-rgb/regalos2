import Anthropic from "@anthropic-ai/sdk"
import { MedusaError } from "@medusajs/framework/utils"

/**
 * Una sola puerta para hablar con la IA. Funciona con DeepSeek (el que se usa por defecto)
 * o con Claude, según qué clave esté cargada. Así el resto del sistema no sabe con cuál habla.
 *
 *   DEEPSEEK_API_KEY   -> DeepSeek (modelo DEEPSEEK_MODEL, por defecto deepseek-flash)
 *   ANTHROPIC_API_KEY  -> Claude  (modelo AI_MODEL, por defecto claude-opus-5-5)
 *   AI_PROVIDER        -> "deepseek" o "anthropic" para elegir si hay las dos claves
 */
export type LlmProvider = "deepseek" | "anthropic"

export type LlmMessage = { role: "user" | "assistant"; content: string }

export type LlmRequest = {
  system: string
  messages: LlmMessage[]
  maxTokens: number
  /** La respuesta tiene que ser un JSON. Con DeepSeek el prompt debe nombrar "json" y dar un ejemplo. */
  json?: { schema: Record<string, unknown> }
}

export type LlmResult = { text: string; refused: boolean }

export function llmProvider(env: NodeJS.ProcessEnv = process.env): LlmProvider | null {
  const wanted = env.AI_PROVIDER?.toLowerCase()
  if (wanted === "deepseek" && env.DEEPSEEK_API_KEY) return "deepseek"
  if (wanted === "anthropic" && env.ANTHROPIC_API_KEY) return "anthropic"
  if (env.DEEPSEEK_API_KEY) return "deepseek"
  if (env.ANTHROPIC_API_KEY) return "anthropic"
  return null
}

export const aiEnabled = () => llmProvider() !== null

const DEEPSEEK_URL = "https://api.deepseek.com/chat/completions"
const TIMEOUT_MS = 30_000

const unavailable = () => new MedusaError(MedusaError.Types.UNEXPECTED_STATE, "No pudimos usar la inteligencia artificial ahora.")
const busy = () => new MedusaError(MedusaError.Types.NOT_ALLOWED, "Hay mucha demanda en este momento. Probá de nuevo en un minuto.")

async function viaDeepSeek(req: LlmRequest): Promise<LlmResult> {
  const model = process.env.DEEPSEEK_MODEL || "deepseek-flash"
  let response: Response
  try {
    response = await fetch(DEEPSEEK_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: req.system }, ...req.messages],
        max_tokens: req.maxTokens,
        stream: false,
        // Escribir una dedicatoria o conversar no necesita razonar a fondo: sin pensar es más rápido y barato
        thinking: { type: "disabled" },
        ...(req.json ? { response_format: { type: "json_object" } } : {}),
      }),
    })
  } catch {
    throw unavailable()
  }

  if (response.status === 429) {
    throw busy()
  }
  if (!response.ok) {
    throw unavailable()
  }
  const body = (await response.json().catch(() => null)) as {
    choices?: { message?: { content?: string | null }; finish_reason?: string }[]
  } | null
  const choice = body?.choices?.[0]
  return {
    text: choice?.message?.content ?? "",
    refused: choice?.finish_reason === "content_filter",
  }
}

let anthropic: Anthropic | null = null

async function viaClaude(req: LlmRequest): Promise<LlmResult> {
  const model = process.env.AI_MODEL || process.env.DEDICATION_MODEL || "claude-opus-5-5"
  // Los modelos grandes pueden negarse por seguridad; se deja que otro modelo continúe
  const fallback = /^(claude-opus-5|claude-fable|claude-sonnet-5-5)/.test(model)
  let response
  try {
    anthropic ??= new Anthropic({ timeout: TIMEOUT_MS, maxRetries: 1 })
    response = await anthropic.beta.messages.create({
      model,
      max_tokens: req.maxTokens,
      system: req.system,
      output_config: {
        effort: "low",
        ...(req.json ? { format: { type: "json_schema", schema: req.json.schema } } : {}),
      },
      messages: req.messages,
      ...(fallback ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    })
  } catch (error) {
    throw error instanceof Anthropic.RateLimitError ? busy() : unavailable()
  }
  return {
    text: response.content
      .filter((block): block is Anthropic.Beta.BetaTextBlock => block.type === "text")
      .map((block) => block.text)
      .join(req.json ? "" : "\n"),
    refused: response.stop_reason === "refusal",
  }
}

/** Pide una respuesta a la IA configurada. Los errores salen con un mensaje claro y sin detalles internos. */
export async function llmComplete(req: LlmRequest): Promise<LlmResult> {
  const provider = llmProvider()
  if (!provider) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "La inteligencia artificial no está configurada.")
  }
  return provider === "deepseek" ? viaDeepSeek(req) : viaClaude(req)
}
