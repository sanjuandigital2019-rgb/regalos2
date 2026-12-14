import { canTransition } from "../../delivery-status"

describe("canTransition", () => {
  it("sigue el flujo normal paso a paso", () => {
    expect(canTransition("scheduled", "received")).toBe(true)
    expect(canTransition("received", "preparing")).toBe(true)
    expect(canTransition("preparing", "ready_for_pickup")).toBe(true)
    expect(canTransition("ready_for_pickup", "shipped")).toBe(true)
    expect(canTransition("shipped", "delivered")).toBe(true)
  })

  it("no permite saltear pasos ni volver atras", () => {
    expect(canTransition("received", "shipped")).toBe(false)
    expect(canTransition("shipped", "preparing")).toBe(false)
    expect(canTransition("delivered", "problem")).toBe(false)
  })

  it("cualquier estado activo puede derivar en Problema y volver al estado anterior", () => {
    expect(canTransition("preparing", "problem")).toBe(true)
    expect(canTransition("problem", "preparing", "preparing")).toBe(true)
    expect(canTransition("problem", "shipped", "preparing")).toBe(false)
    expect(canTransition("problem", "cancelled")).toBe(true)
  })
})
