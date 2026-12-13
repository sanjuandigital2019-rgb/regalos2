import { MemoryCounter, visitorOf, visitorSignature, withinLimits } from "../ai-limits"

describe("withinLimits", () => {
  const rules = [
    { name: "min", windowSeconds: 60, max: 2 },
    { name: "hora", windowSeconds: 3600, max: 3 },
  ]

  it("frena al pasarse y vuelve a dejar pasar en la ventana siguiente", async () => {
    let now = 0
    const counter = new MemoryCounter(() => now)
    expect(await withinLimits(counter, "a", rules, now)).toBe(true)
    expect(await withinLimits(counter, "a", rules, now)).toBe(true)
    expect(await withinLimits(counter, "a", rules, now)).toBe(false)
    expect(await withinLimits(counter, "b", rules, now)).toBe(true)
    now = 61_000
    // Ya paso el minuto, pero la hora lleva 4 intentos (el rechazado tambien cuenta)
    expect(await withinLimits(counter, "a", rules, now)).toBe(false)
    now = 3_601_000
    expect(await withinLimits(counter, "a", rules, now)).toBe(true)
  })
})

describe("visitorOf", () => {
  const secret = "compartida"

  it("confia en la IP que la tienda firma", () => {
    const req = {
      ip: "10.0.0.1",
      headers: { "x-visitor-ip": "200.1.2.3", "x-visitor-signature": visitorSignature(secret, "200.1.2.3") },
    }
    expect(visitorOf(req as any, secret)).toBe("200.1.2.3")
  })

  it("ignora una IP sin firma o con firma falsa", () => {
    expect(visitorOf({ ip: "10.0.0.1", headers: { "x-visitor-ip": "200.1.2.3" } } as any, secret)).toBe("10.0.0.1")
    expect(
      visitorOf(
        { ip: "10.0.0.1", headers: { "x-visitor-ip": "200.1.2.3", "x-visitor-signature": "f".repeat(64) } } as any,
        secret
      )
    ).toBe("10.0.0.1")
  })

  it("nunca usa x-forwarded-for inventado", () => {
    expect(visitorOf({ ip: "10.0.0.1", headers: { "x-forwarded-for": "1.1.1.1" } } as any, secret)).toBe("10.0.0.1")
  })

  it("sin clave compartida usa la IP de la conexion", () => {
    const req = { ip: "10.0.0.1", headers: { "x-visitor-ip": "200.1.2.3", "x-visitor-signature": "x" } }
    expect(visitorOf(req as any, undefined)).toBe("10.0.0.1")
  })
})
