import { statusChangeError } from "../../delivery-status"

describe("statusChangeError", () => {
  it("acepta el paso siguiente y rechaza saltear pasos", () => {
    expect(statusChangeError({ from: "received", to: "preparing" })).toBeNull()
    expect(statusChangeError({ from: "received", to: "shipped", carrier_name: "Andreani" })).toBe(
      'No se puede pasar de "Pedido recibido" a "Enviado".'
    )
  })
  it("pide el motivo para marcar un problema y la mensajeria para enviar", () => {
    expect(statusChangeError({ from: "preparing", to: "problem" })).toMatch(/qué problema/)
    expect(statusChangeError({ from: "preparing", to: "problem", problem_reason: "Sin stock de la vela" })).toBeNull()
    expect(statusChangeError({ from: "ready_for_pickup", to: "shipped" })).toMatch(/mensajería/)
    expect(statusChangeError({ from: "ready_for_pickup", to: "shipped", carrier_name: "Andreani" })).toBeNull()
  })
  it("de Problema vuelve solo al estado anterior o se cancela", () => {
    expect(statusChangeError({ from: "problem", to: "preparing", previous: "preparing" })).toBeNull()
    expect(
      statusChangeError({ from: "problem", to: "shipped", previous: "preparing", carrier_name: "x" })
    ).not.toBeNull()
    expect(statusChangeError({ from: "problem", to: "cancelled" })).toBeNull()
  })
})
