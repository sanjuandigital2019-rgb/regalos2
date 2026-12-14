import { sessionStatusFor, signatureFor, verifySignature } from "../status"

describe("sessionStatusFor", () => {
  it("un pago aprobado cuenta como cobrado, aunque haya intentos rechazados antes", () => {
    expect(sessionStatusFor([{ status: "rejected" }, { status: "approved" }])).toBe("captured")
  })
  it("pendiente mientras el medio de pago no confirma", () => {
    expect(sessionStatusFor([{ status: "in_process" }])).toBe("pending")
    expect(sessionStatusFor([{ status: "pending" }])).toBe("pending")
  })
  it("un rechazo deja reintentar con otro medio, y sin pagos se espera al cliente", () => {
    expect(sessionStatusFor([{ status: "rejected" }])).toBe("requires_more")
    expect(sessionStatusFor([])).toBe("requires_more")
  })
})

describe("verifySignature", () => {
  const secret = "clave-secreta"
  const header = signatureFor(secret, "ABC123", "req-1", "1700000000")

  it("acepta una notificacion firmada con la clave", () => {
    expect(verifySignature({ secret, signatureHeader: header, requestId: "req-1", dataId: "abc123" })).toBe(true)
  })
  it("rechaza si cambia el id, la clave o falta la firma", () => {
    expect(verifySignature({ secret, signatureHeader: header, requestId: "req-1", dataId: "otro" })).toBe(false)
    expect(verifySignature({ secret: "otra", signatureHeader: header, requestId: "req-1", dataId: "abc123" })).toBe(
      false
    )
    expect(verifySignature({ secret, requestId: "req-1", dataId: "abc123" })).toBe(false)
    expect(verifySignature({ secret, signatureHeader: "basura", requestId: "req-1", dataId: "abc123" })).toBe(false)
  })
})
