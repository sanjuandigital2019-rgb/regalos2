import { AppError } from "../../errors"
import { MpPayment } from "./status"

export type MercadoPagoOptions = {
  /** Access token de la cuenta que cobra (de prueba o de produccion) */
  accessToken: string
}

export type Preference = {
  id: string
  init_point: string
  sandbox_init_point?: string
}

const API = "https://api.mercadopago.com"

export type PreferenceInput = {
  title: string
  amount: number
  currency: string
  externalReference: string
  payerEmail?: string
  notificationUrl?: string
  returnUrl?: string
  maxInstallments?: number
  /** Hasta cuando se puede pagar (despues el pedido vence y se libera el stock) */
  expiresAt?: Date
}

/** Fecha con hora de Argentina y su diferencia (el formato que documenta Mercado Pago). */
const mpDate = (d: Date) => new Date(d.getTime() - 3 * 3600_000).toISOString().replace("Z", "-03:00")

/** Cliente minimo de la API de Mercado Pago (Checkout Pro). */
export class MercadoPagoClient {
  constructor(private readonly options: MercadoPagoOptions) {}

  /** true con credenciales de prueba: el pago va al sitio de prueba */
  get sandbox() {
    return this.options.accessToken.startsWith("TEST-")
  }

  private async request<T>(method: string, path: string, body?: unknown, idempotencyKey?: string): Promise<T> {
    const response = await fetch(`${API}${path}`, {
      method,
      signal: AbortSignal.timeout(15_000),
      headers: {
        Authorization: `Bearer ${this.options.accessToken}`,
        "Content-Type": "application/json",
        ...(idempotencyKey ? { "X-Idempotency-Key": idempotencyKey } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const text = await response.text()
    let json: { message?: string; error?: string } = {}
    try {
      json = text ? JSON.parse(text) : {}
    } catch {
      // Una caida de Mercado Pago puede responder HTML
    }
    if (!response.ok) {
      throw new AppError(
        AppError.Types.UNEXPECTED_STATE,
        `Mercado Pago respondió ${response.status}: ${json.message ?? json.error ?? "sin detalle"}`
      )
    }
    return json as T
  }

  private preferenceBody(input: PreferenceInput) {
    const returnUrl = input.returnUrl
    return {
      items: [
        {
          id: input.externalReference,
          title: input.title,
          quantity: 1,
          unit_price: input.amount,
          currency_id: input.currency.toUpperCase(),
        },
      ],
      external_reference: input.externalReference,
      ...(input.payerEmail ? { payer: { email: input.payerEmail } } : {}),
      ...(input.notificationUrl ? { notification_url: input.notificationUrl } : {}),
      ...(returnUrl
        ? { back_urls: { success: returnUrl, pending: returnUrl, failure: returnUrl }, auto_return: "approved" }
        : {}),
      // El stock y la franja se guardan 30 minutos: solo medios que se aprueban o rechazan en el momento
      binary_mode: true,
      payment_methods: {
        excluded_payment_types: [{ id: "ticket" }, { id: "atm" }],
        ...(input.maxInstallments ? { installments: input.maxInstallments } : {}),
      },
      ...(input.expiresAt ? { expires: true, expiration_date_to: mpDate(input.expiresAt) } : {}),
      statement_descriptor: "REGALARIA",
    }
  }

  createPreference(input: PreferenceInput) {
    return this.request<Preference>(
      "POST",
      "/checkout/preferences",
      this.preferenceBody(input),
      input.externalReference
    )
  }

  updatePreference(id: string, input: PreferenceInput) {
    return this.request<Preference>("PUT", `/checkout/preferences/${id}`, this.preferenceBody(input))
  }

  getPayment(id: string | number) {
    return this.request<MpPayment>("GET", `/v1/payments/${id}`)
  }

  async searchPayments(externalReference: string): Promise<MpPayment[]> {
    const result = await this.request<{ results: MpPayment[] }>(
      "GET",
      `/v1/payments/search?external_reference=${encodeURIComponent(externalReference)}&sort=date_created&criteria=desc`
    )
    return result.results ?? []
  }

  /** La clave identifica cada devolucion: repetirla devuelve la misma, sin sacar dinero dos veces. */
  refund(paymentId: string | number, amount: number, key = "total") {
    return this.request<{ id: number; status: string }>(
      "POST",
      `/v1/payments/${paymentId}/refunds`,
      { amount },
      `refund-${paymentId}-${key}-${amount}`
    )
  }

  cancelPayment(paymentId: string | number) {
    return this.request<MpPayment>("PUT", `/v1/payments/${paymentId}`, { status: "cancelled" })
  }
}
