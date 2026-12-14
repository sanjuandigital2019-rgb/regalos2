import { claimsProblem, startGoogleFlow } from "../google"
import { hashPassword, passwordProblem, verifyPassword } from "../password"

describe("datos del id_token de Google", () => {
  const ok = {
    iss: "https://accounts.google.com",
    aud: "cliente",
    exp: Math.floor(Date.now() / 1000) + 600,
    sub: "123",
    email: "a@b.com",
    email_verified: true,
    nonce: "n1",
  }

  it("acepta un token correcto", () => {
    expect(claimsProblem(ok, "cliente", "n1")).toBeNull()
  })

  it.each([
    [{ aud: "otro" }, "audiencia"],
    [{ iss: "https://malo.com" }, "emisor"],
    [{ exp: 1 }, "vencido"],
    [{ nonce: "n2" }, "nonce"],
    [{ email_verified: false }, "email"],
  ])("rechaza %o", (change, problem) => {
    expect(claimsProblem({ ...ok, ...change }, "cliente", "n1")).toBe(problem)
  })

  it("arma la dirección con PKCE y estado al azar", () => {
    const { url, flow } = startGoogleFlow("https://regalaria.com.ar/ar/auth/google/callback", "cliente")
    const q = new URL(url).searchParams
    expect(q.get("code_challenge_method")).toBe("S256")
    expect(q.get("state")).toBe(flow.state)
    expect(q.get("code_challenge")).not.toBe(flow.verifier)
    expect(startGoogleFlow("x", "cliente").flow.state).not.toBe(flow.state)
  })
})

describe("contraseñas", () => {
  it("guarda un hash con sal y lo verifica", async () => {
    const a = await hashPassword("una-clave-larga")
    const b = await hashPassword("una-clave-larga")
    expect(a).not.toBe(b)
    expect(await verifyPassword("una-clave-larga", a)).toBe(true)
    expect(await verifyPassword("otra-clave-larga", a)).toBe(false)
    expect(await verifyPassword("x", null)).toBe(false)
    expect(await verifyPassword("x", "basura")).toBe(false)
  })

  it("pide un largo mínimo", () => {
    expect(passwordProblem("corta")).toMatch("al menos")
    expect(passwordProblem("suficientemente-larga")).toBeNull()
  })
})
