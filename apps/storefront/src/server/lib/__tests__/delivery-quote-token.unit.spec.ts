import { readQuote, signQuote } from "../delivery-quote-token"

const env = { SESSION_SECRET: "x".repeat(40) }
const payload = {
  cart_id: "cart_1",
  location_id: "sloc_1",
  amount: 4210,
  expires_at: 2_000,
  address_hash: "abc",
  latitude: -34.58,
  longitude: -58.42,
  date: "2026-12-20",
  window: { starts_at: "10:00", ends_at: "13:00" },
  asap: false,
}

describe("cotizacion firmada", () => {
  it("se lee mientras no vence", () => {
    const token = signQuote(payload, env)
    expect(readQuote(token, 1_000, env)).toEqual(payload)
    expect(readQuote(token, 3_000, env)).toBeNull()
    // Sin mirar el vencimiento (precio ya aceptado en el carrito)
    expect(readQuote(token, null, env)).toEqual(payload)
  })

  it("no se puede cambiar el precio ni firmar con otra clave", () => {
    const token = signQuote(payload, env)
    const [, signature] = token.split(".")
    const cheaper = Buffer.from(JSON.stringify({ ...payload, amount: 1 })).toString("base64url")
    expect(readQuote(`${cheaper}.${signature}`, 1_000, env)).toBeNull()
    expect(readQuote(signQuote(payload, { SESSION_SECRET: "y".repeat(40) }), 1_000, env)).toBeNull()
    expect(readQuote("basura", 1_000, env)).toBeNull()
    expect(readQuote(undefined, 1_000, env)).toBeNull()
  })
})
