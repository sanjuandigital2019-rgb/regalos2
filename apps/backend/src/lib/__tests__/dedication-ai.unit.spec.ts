const create = jest.fn()

jest.mock("@anthropic-ai/sdk", () => {
  class RateLimitError extends Error {}
  const Anthropic = jest.fn().mockImplementation(() => ({ beta: { messages: { create } } }))
  Object.assign(Anthropic, { RateLimitError })
  return { __esModule: true, default: Anthropic }
})

import { dedicationsEnabled, writeDedication } from "../dedication-ai"

const request = { tone: "carinoso" as const, about: "Mi mamá cumple 60", items: ["Vela"], max_length: 200 }
const ok = (text: string) => ({ stop_reason: "end_turn", content: [{ type: "text", text }] })

beforeEach(() => {
  create.mockReset()
  delete process.env.DEDICATION_MODEL
})

describe("dedicatoria con IA", () => {
  it("pide el mensaje a Claude Opus 5.5 con esfuerzo bajo y sin parametros removidos", async () => {
    create.mockResolvedValue(ok('"Feliz cumple, mamá. Gracias por cuidarnos siempre."'))
    const message = await writeDedication(request)

    expect(message).toBe("Feliz cumple, mamá. Gracias por cuidarnos siempre.")
    const params = create.mock.calls[0][0]
    expect(params.model).toBe("claude-opus-5-5")
    expect(params.output_config).toEqual({ effort: "low" })
    expect(params.fallbacks).toBe("default")
    expect(params.betas).toContain("server-side-fallback-2026-07-01")
    for (const removed of ["temperature", "top_p", "top_k", "thinking", "tool_choice"]) {
      expect(params).not.toHaveProperty(removed)
    }
    expect(params.messages).toHaveLength(1)
    expect(params.messages[0].content).toContain("<cliente>\nMi mamá cumple 60\n</cliente>")
  })

  it("se puede cambiar el modelo y entonces no pide fallbacks", async () => {
    process.env.DEDICATION_MODEL = "claude-haiku-5-5"
    create.mockResolvedValue(ok("Feliz cumple, mamá. Gracias por cuidarnos siempre."))
    await writeDedication(request)
    const params = create.mock.calls[0][0]
    expect(params.model).toBe("claude-haiku-5-5")
    expect(params).not.toHaveProperty("fallbacks")
    expect(params).not.toHaveProperty("betas")
  })

  it("nunca devuelve mas del largo pedido", async () => {
    create.mockResolvedValue(ok("Gracias por estar siempre a mi lado. ".repeat(20)))
    expect((await writeDedication({ ...request, max_length: 100 })).length).toBeLessThanOrEqual(100)
  })

  it("explica la negativa del modelo sin mostrar texto", async () => {
    create.mockResolvedValue({ stop_reason: "refusal", content: [] })
    await expect(writeDedication(request)).rejects.toThrow(/otra forma/)
  })

  it("si Claude falla, el error es claro y no filtra detalles", async () => {
    create.mockRejectedValue(new Error("401 invalid x-api-key sk-ant-secreto"))
    const error = await writeDedication(request).catch((e) => e)
    expect(error.message).toBe("No pudimos escribir la dedicatoria ahora.")
    expect(error.message).not.toMatch(/sk-ant/)
  })

  it("avisa si esta habilitada segun la clave", () => {
    delete process.env.ANTHROPIC_API_KEY
    expect(dedicationsEnabled()).toBe(false)
    process.env.ANTHROPIC_API_KEY = "x"
    expect(dedicationsEnabled()).toBe(true)
    delete process.env.ANTHROPIC_API_KEY
  })
})
