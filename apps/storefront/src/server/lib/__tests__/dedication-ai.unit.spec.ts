const { llmComplete } = vi.hoisted(() => ({ llmComplete: vi.fn() }))

vi.mock("../llm", () => ({
  llmComplete: (...args: unknown[]) => llmComplete(...args),
  aiEnabled: () => true,
}))

import { dedicationsEnabled, writeDedication } from "../dedication-ai"

const request = { tone: "carinoso" as const, about: "Mi mamá cumple 60", items: ["Vela"], max_length: 200 }
const reply = (text: string, refused = false) => ({ text, refused })

beforeEach(() => llmComplete.mockReset())

describe("dedicatoria con IA", () => {
  it("pide el mensaje con lo que contó el cliente como dato y lo deja limpio", async () => {
    llmComplete.mockResolvedValue(reply('"Feliz cumple, mamá. Gracias por cuidarnos siempre."'))
    const message = await writeDedication(request)

    expect(message).toBe("Feliz cumple, mamá. Gracias por cuidarnos siempre.")
    const call = llmComplete.mock.calls[0][0]
    expect(call.system).toMatch(/dedicatorias cortas/)
    expect(call.messages).toHaveLength(1)
    expect(call.messages[0].content).toContain("<cliente>\nMi mamá cumple 60\n</cliente>")
    expect(call).not.toHaveProperty("json")
  })

  it("nunca devuelve más del largo pedido", async () => {
    llmComplete.mockResolvedValue(reply("Gracias por estar siempre a mi lado. ".repeat(20)))
    expect((await writeDedication({ ...request, max_length: 100 })).length).toBeLessThanOrEqual(100)
  })

  it("explica la negativa del modelo", async () => {
    llmComplete.mockResolvedValue(reply("", true))
    await expect(writeDedication(request)).rejects.toThrow(/otra forma/)
  })

  it("si la respuesta viene vacía, falla con un mensaje claro", async () => {
    llmComplete.mockResolvedValue(reply("  "))
    await expect(writeDedication(request)).rejects.toThrow(/No pudimos escribir la dedicatoria/)
  })

  it("se habilita según la IA configurada", () => {
    expect(dedicationsEnabled()).toBe(true)
  })
})
