const { create } = vi.hoisted(() => ({ create: vi.fn() }))

vi.mock("@anthropic-ai/sdk", () => {
  class RateLimitError extends Error {}
  const Anthropic = vi.fn(function () {
    return { beta: { messages: { create } } }
  })
  Object.assign(Anthropic, { RateLimitError })
  return { default: Anthropic }
})

import { llmComplete, llmProvider } from "../llm"

const fetchMock = vi.fn()
const ORIGINAL_ENV = { ...process.env }

const deepseekReply = (content: string | null, finish = "stop", status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => ({ choices: [{ message: { content }, finish_reason: finish }] }),
})

beforeEach(() => {
  create.mockReset()
  fetchMock.mockReset()
  ;(global as unknown as { fetch: unknown }).fetch = fetchMock
  process.env = { ...ORIGINAL_ENV }
  for (const key of [
    "DEEPSEEK_API_KEY",
    "ANTHROPIC_API_KEY",
    "AI_PROVIDER",
    "DEEPSEEK_MODEL",
    "AI_MODEL",
    "DEDICATION_MODEL",
  ]) {
    delete process.env[key]
  }
})
afterAll(() => {
  process.env = ORIGINAL_ENV
})

describe("qué IA se usa", () => {
  it("sin claves, la IA está apagada", () => {
    expect(llmProvider()).toBeNull()
  })

  it("con una sola clave usa esa", () => {
    expect(llmProvider({ DEEPSEEK_API_KEY: "a" })).toBe("deepseek")
    expect(llmProvider({ ANTHROPIC_API_KEY: "a" })).toBe("anthropic")
  })

  it("con las dos, DeepSeek por defecto o la que se elija", () => {
    expect(llmProvider({ DEEPSEEK_API_KEY: "a", ANTHROPIC_API_KEY: "b" })).toBe("deepseek")
    expect(llmProvider({ DEEPSEEK_API_KEY: "a", ANTHROPIC_API_KEY: "b", AI_PROVIDER: "anthropic" })).toBe("anthropic")
    // Si se elige una sin clave, no se rompe: usa la que está
    expect(llmProvider({ DEEPSEEK_API_KEY: "a", AI_PROVIDER: "anthropic" })).toBe("deepseek")
  })
})

describe("DeepSeek", () => {
  beforeEach(() => {
    process.env.DEEPSEEK_API_KEY = "sk-secreto"
  })

  it("manda el pedido con el formato de DeepSeek, sin pensar y con la clave en el encabezado", async () => {
    fetchMock.mockResolvedValue(deepseekReply("Hola, ¿cómo estás?"))
    const result = await llmComplete({
      system: "Sos Chispa",
      messages: [{ role: "user", content: "Hola" }],
      maxTokens: 300,
    })

    expect(result).toEqual({ text: "Hola, ¿cómo estás?", refused: false })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe("https://api.deepseek.com/chat/completions")
    expect(init.headers.Authorization).toBe("Bearer sk-secreto")
    const body = JSON.parse(init.body)
    expect(body.model).toBe("deepseek-flash")
    expect(body.thinking).toEqual({ type: "disabled" })
    expect(body.max_tokens).toBe(300)
    expect(body.messages).toEqual([
      { role: "system", content: "Sos Chispa" },
      { role: "user", content: "Hola" },
    ])
    expect(body).not.toHaveProperty("response_format")
  })

  it("pide JSON cuando hace falta y permite cambiar de modelo", async () => {
    process.env.DEEPSEEK_MODEL = "deepseek-v4-pro"
    fetchMock.mockResolvedValue(deepseekReply('{"picks":[]}'))
    await llmComplete({
      system: "json",
      messages: [{ role: "user", content: "x" }],
      maxTokens: 100,
      json: { schema: {} },
    })
    const body = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(body.response_format).toEqual({ type: "json_object" })
    expect(body.model).toBe("deepseek-v4-pro")
  })

  it("avisa si el contenido fue filtrado", async () => {
    fetchMock.mockResolvedValue(deepseekReply("", "content_filter"))
    const result = await llmComplete({ system: "s", messages: [{ role: "user", content: "x" }], maxTokens: 10 })
    expect(result.refused).toBe(true)
  })

  it("devuelve texto vacío si la respuesta no trae contenido", async () => {
    fetchMock.mockResolvedValue(deepseekReply(null))
    expect((await llmComplete({ system: "s", messages: [{ role: "user", content: "x" }], maxTokens: 10 })).text).toBe(
      ""
    )
  })

  it("los errores no filtran la clave ni detalles", async () => {
    fetchMock.mockResolvedValue(deepseekReply(null, "stop", 401))
    const error = await llmComplete({ system: "s", messages: [{ role: "user", content: "x" }], maxTokens: 10 }).catch(
      (e) => e
    )
    expect(error.message).toBe("No pudimos usar la inteligencia artificial ahora.")
    expect(error.message).not.toMatch(/sk-/)

    fetchMock.mockRejectedValue(new Error("connect ECONNREFUSED sk-secreto"))
    const network = await llmComplete({ system: "s", messages: [{ role: "user", content: "x" }], maxTokens: 10 }).catch(
      (e) => e
    )
    expect(network.message).toBe("No pudimos usar la inteligencia artificial ahora.")
  })

  it("distingue el exceso de demanda", async () => {
    fetchMock.mockResolvedValue(deepseekReply(null, "stop", 429))
    const error = await llmComplete({ system: "s", messages: [{ role: "user", content: "x" }], maxTokens: 10 }).catch(
      (e) => e
    )
    expect(error.message).toMatch(/mucha demanda/)
  })
})

describe("Claude", () => {
  beforeEach(() => {
    process.env.ANTHROPIC_API_KEY = "sk-ant-x"
  })

  it("usa Opus 5.5 con esfuerzo bajo, fallbacks y sin parámetros removidos", async () => {
    create.mockResolvedValue({ stop_reason: "end_turn", content: [{ type: "text", text: "Listo" }] })
    const result = await llmComplete({ system: "s", messages: [{ role: "user", content: "x" }], maxTokens: 200 })
    expect(result).toEqual({ text: "Listo", refused: false })
    const params = create.mock.calls[0][0]
    expect(params.model).toBe("claude-opus-5-5")
    expect(params.output_config).toEqual({ effort: "low" })
    expect(params.fallbacks).toBe("default")
    for (const removed of ["temperature", "top_p", "top_k", "thinking", "tool_choice"]) {
      expect(params).not.toHaveProperty(removed)
    }
  })

  it("con un modelo chico no pide fallbacks, y pide JSON con esquema", async () => {
    process.env.AI_MODEL = "claude-haiku-5-5"
    create.mockResolvedValue({ stop_reason: "end_turn", content: [{ type: "text", text: "{}" }] })
    await llmComplete({
      system: "s",
      messages: [{ role: "user", content: "x" }],
      maxTokens: 200,
      json: { schema: { type: "object" } },
    })
    const params = create.mock.calls[0][0]
    expect(params.model).toBe("claude-haiku-5-5")
    expect(params).not.toHaveProperty("fallbacks")
    expect(params.output_config.format).toEqual({ type: "json_schema", schema: { type: "object" } })
  })

  it("marca la negativa del modelo", async () => {
    create.mockResolvedValue({ stop_reason: "refusal", content: [] })
    expect(
      (await llmComplete({ system: "s", messages: [{ role: "user", content: "x" }], maxTokens: 10 })).refused
    ).toBe(true)
  })
})
