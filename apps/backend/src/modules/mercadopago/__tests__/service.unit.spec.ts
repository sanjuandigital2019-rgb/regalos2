import MercadoPagoProviderService from "../service"
import { signatureFor } from "../status"

type Call = { method: string; path: string; body?: any }

function mockApi(responses: (call: Call) => unknown) {
  const calls: Call[] = []
  const spy = jest.spyOn(global, "fetch").mockImplementation(async (url, init) => {
    const call: Call = {
      method: (init?.method as string) ?? "GET",
      path: String(url).replace("https://api.mercadopago.com", ""),
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    }
    calls.push(call)
    return new Response(JSON.stringify(responses(call)), { status: 200 })
  })
  return { calls, spy }
}

const options = {
  accessToken: "TEST-token",
  webhookSecret: "clave-secreta",
  backendUrl: "https://api.regalos.test/",
  storefrontUrl: "https://regalos.test",
}
const service = () => new MercadoPagoProviderService({}, options)

afterEach(() => jest.restoreAllMocks())

describe("MercadoPagoProviderService", () => {
  it("crea la preferencia con el monto, la referencia de la sesion y las URLs", async () => {
    const { calls } = mockApi(() => ({ id: "pref_1", init_point: "https://mp/pay" }))
    const result = await service().initiatePayment({
      amount: 18300,
      currency_code: "ars",
      data: { session_id: "payses_1" },
      context: { customer: { id: "c", email: "ana@mail.com" } },
    })

    expect(result).toMatchObject({
      id: "pref_1",
      status: "pending",
      data: { preference_id: "pref_1", init_point: "https://mp/pay", checkout_url: "https://mp/pay", external_reference: "payses_1", amount: 18300 },
    })
    expect(calls[0].body).toMatchObject({
      items: [{ unit_price: 18300, currency_id: "ARS", quantity: 1 }],
      external_reference: "payses_1",
      payer: { email: "ana@mail.com" },
      notification_url: "https://api.regalos.test/hooks/payment/mercadopago_mercadopago",
      back_urls: { success: "https://regalos.test/api/payment-return" },
      auto_return: "approved",
    })
  })

  it("actualiza la preferencia solo si cambio el monto", async () => {
    const { calls } = mockApi(() => ({ id: "pref_1", init_point: "x" }))
    const data = { preference_id: "pref_1", external_reference: "payses_1", amount: 1000, currency_code: "ars" }
    await service().updatePayment({ amount: 1000, currency_code: "ars", data })
    expect(calls).toHaveLength(0)
    await service().updatePayment({ amount: 1500, currency_code: "ars", data })
    expect(calls[0]).toMatchObject({ method: "PUT", path: "/checkout/preferences/pref_1" })
    expect(calls[0].body.items[0].unit_price).toBe(1500)
  })

  it("autoriza (cobrado) cuando hay un pago aprobado por el monto del pedido", async () => {
    mockApi(() => ({ results: [{ id: 99, status: "approved", transaction_amount: 18300 }] }))
    const result = await service().authorizePayment({ data: { external_reference: "payses_1", amount: 18300 } })
    expect(result).toMatchObject({ status: "captured", data: { payment_id: "99" } })
  })

  it("rechaza un pago aprobado por otro monto", async () => {
    mockApi(() => ({ results: [{ id: 99, status: "approved", transaction_amount: 100 }] }))
    await expect(
      service().authorizePayment({ data: { external_reference: "payses_1", amount: 18300 } })
    ).rejects.toThrow("no coincide")
  })

  it("queda pendiente o a la espera del cliente segun los pagos", async () => {
    mockApi(() => ({ results: [{ id: 1, status: "in_process", transaction_amount: 5 }] }))
    expect((await service().authorizePayment({ data: { external_reference: "r", amount: 5 } })).status).toBe("pending")
    mockApi(() => ({ results: [] }))
    expect((await service().authorizePayment({ data: { external_reference: "r", amount: 5 } })).status).toBe("requires_more")
  })

  it("devuelve dinero con el id del pago aprobado", async () => {
    const { calls } = mockApi(() => ({ id: 7, status: "approved" }))
    await service().refundPayment({ amount: 500, data: { payment_id: "99" } })
    expect(calls[0]).toMatchObject({ method: "POST", path: "/v1/payments/99/refunds", body: { amount: 500 } })
    await expect(service().refundPayment({ amount: 1, data: {} })).rejects.toThrow("no tiene un pago")
  })

  describe("notificaciones", () => {
    const payload = (body: Record<string, unknown>, headers: Record<string, string>) => ({ data: body, rawData: "", headers })
    const signed = (id: string) => ({
      "x-signature": signatureFor("clave-secreta", id, "req-1", "1700000000"),
      "x-request-id": "req-1",
    })

    it("consulta el pago a la API y confirma la sesion cuando esta aprobado", async () => {
      const { calls } = mockApi(() => ({ id: 99, status: "approved", transaction_amount: 18300, external_reference: "payses_1" }))
      const result = await service().getWebhookActionAndData(
        payload({ type: "payment", data: { id: "99" } }, signed("99"))
      )
      expect(calls[0].path).toBe("/v1/payments/99")
      expect(result).toEqual({ action: "captured", data: { session_id: "payses_1", amount: 18300 } })
    })

    it("informa pendiente y fallido segun el estado del pago", async () => {
      mockApi(() => ({ id: 99, status: "in_process", transaction_amount: 5, external_reference: "s" }))
      expect((await service().getWebhookActionAndData(payload({ type: "payment", data: { id: "99" } }, signed("99")))).action).toBe("pending")
      mockApi(() => ({ id: 99, status: "rejected", transaction_amount: 5, external_reference: "s" }))
      expect((await service().getWebhookActionAndData(payload({ type: "payment", data: { id: "99" } }, signed("99")))).action).toBe("failed")
    })

    it("ignora firmas invalidas, otros tipos de aviso y pagos sin referencia, sin llamar a la API", async () => {
      const { spy } = mockApi(() => ({}))
      const s = service()
      expect((await s.getWebhookActionAndData(payload({ type: "payment", data: { id: "99" } }, { "x-signature": "ts=1,v1=00" }))).action).toBe("not_supported")
      expect((await s.getWebhookActionAndData(payload({ type: "merchant_order", data: { id: "1" } }, signed("1")))).action).toBe("not_supported")
      expect(spy).not.toHaveBeenCalled()
      mockApi(() => ({ id: 99, status: "approved", transaction_amount: 5, external_reference: null }))
      expect((await s.getWebhookActionAndData(payload({ type: "payment", data: { id: "99" } }, signed("99")))).action).toBe("not_supported")
    })
  })
})
