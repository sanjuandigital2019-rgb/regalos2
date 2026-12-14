import { AppError } from "../../errors"
import { MpPayment } from "./status"

export type MercadoPagoOptions = {
  /** Access token de la aplicacion (de prueba o de produccion) */
  accessToken: string
  /** Clave secreta de las notificaciones, para verificar la firma */
  webhookSecret?: string
  /** URL publica del backend, para las notificaciones: https://api.midominio.com */
  backendUrl?: string
  /** URL de la tienda, a donde vuelve el cliente despues de pagar */
  storefrontUrl?: string
  /** Cuotas maximas (por defecto las que tenga habilitadas la cuenta) */
  maxInstallments?: number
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

/** Cliente minimo de la API de Mercado Pago (Checkout Pro). */
export class MercadoPagoClient {
  constructor(private readonly options: MercadoPagoOptions) {}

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
    const json = text ? JSON.parse(text) : {}
    if (!response.ok) {
      throw new AppError(
        AppError.Types.UNEXPECTED_STATE,
        `Mercado Pago respondió ${response.status}: ${json.message ?? json.error ?? text}`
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
      ...(input.maxInstallments ? { payment_methods: { installments: input.maxInstallments } } : {}),
      ...(input.expiresAt ? { expires: true, expiration_date_to: input.expiresAt.toISOString() } : {}),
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

  refund(paymentId: string | number, amount: number) {
    return this.request<{ id: number; status: string }>(
      "POST",
      `/v1/payments/${paymentId}/refunds`,
      { amount },
      `refund-${paymentId}-${amount}`
    )
  }

  cancelPayment(paymentId: string | number) {
    return this.request<MpPayment>("PUT", `/v1/payments/${paymentId}`, { status: "cancelled" })
  }
}
