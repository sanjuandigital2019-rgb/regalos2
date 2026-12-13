import {
  AuthorizePaymentInput,
  AuthorizePaymentOutput,
  CancelPaymentInput,
  CancelPaymentOutput,
  CapturePaymentInput,
  CapturePaymentOutput,
  DeletePaymentInput,
  DeletePaymentOutput,
  GetPaymentStatusInput,
  GetPaymentStatusOutput,
  InitiatePaymentInput,
  InitiatePaymentOutput,
  ProviderWebhookPayload,
  RefundPaymentInput,
  RefundPaymentOutput,
  RetrievePaymentInput,
  RetrievePaymentOutput,
  UpdatePaymentInput,
  UpdatePaymentOutput,
  WebhookActionResult,
} from "@medusajs/framework/types"
import { AbstractPaymentProvider, MedusaError } from "@medusajs/framework/utils"
import { MercadoPagoClient, MercadoPagoOptions, PreferenceInput } from "./client"
import { approvedPayment, MpPayment, sessionStatusFor, verifySignature } from "./status"

type SessionData = {
  preference_id?: string
  init_point?: string
  sandbox_init_point?: string
  checkout_url?: string
  external_reference?: string
  amount?: number
  currency_code?: string
  payment_id?: string
}

const toNumber = (value: unknown) => Number(value as number | string)

/**
 * Mercado Pago (Checkout Pro). El cliente paga en la pagina de Mercado Pago y
 * vuelve a la tienda; la compra se confirma cuando el pago figura aprobado,
 * ya sea al volver o por la notificacion (webhook).
 */
class MercadoPagoProviderService extends AbstractPaymentProvider<MercadoPagoOptions> {
  static identifier = "mercadopago"

  protected readonly options_: MercadoPagoOptions
  protected readonly client_: MercadoPagoClient

  static validateOptions(options: MercadoPagoOptions) {
    if (!options?.accessToken) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Falta MERCADOPAGO_ACCESS_TOKEN para activar Mercado Pago."
      )
    }
    if (process.env.NODE_ENV === "production" && !options.webhookSecret) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Falta MERCADOPAGO_WEBHOOK_SECRET: en produccion cada aviso de pago se verifica con su firma."
      )
    }
  }

  constructor(cradle: Record<string, unknown>, options: MercadoPagoOptions) {
    super(cradle, options)
    this.options_ = options
    this.client_ = new MercadoPagoClient(options)
  }

  private preferenceInput(
    data: SessionData | undefined,
    amount: number,
    currency: string,
    email?: string
  ): PreferenceInput {
    const backend = this.options_.backendUrl?.replace(/\/$/, "")
    const storefront = this.options_.storefrontUrl?.replace(/\/$/, "")
    return {
      title: "Tu regalo",
      amount,
      currency,
      externalReference: data?.external_reference ?? "",
      payerEmail: email,
      notificationUrl: backend ? `${backend}/hooks/payment/mercadopago_mercadopago` : undefined,
      returnUrl: storefront ? `${storefront}/api/payment-return` : undefined,
      maxInstallments: this.options_.maxInstallments,
    }
  }

  async initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentOutput> {
    const amount = toNumber(input.amount)
    const reference = (input.data?.session_id as string | undefined) ?? input.context?.idempotency_key
    if (!reference) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "No se pudo identificar la sesión de pago.")
    }
    const data: SessionData = { external_reference: reference, amount, currency_code: input.currency_code }
    const preference = await this.client_.createPreference(
      this.preferenceInput(data, amount, input.currency_code, input.context?.customer?.email)
    )
    return {
      id: preference.id,
      status: "pending",
      data: {
        ...data,
        preference_id: preference.id,
        init_point: preference.init_point,
        sandbox_init_point: preference.sandbox_init_point,
        // Con credenciales de prueba se paga en el entorno de prueba de Mercado Pago
        checkout_url: this.options_.accessToken.startsWith("TEST-")
          ? (preference.sandbox_init_point ?? preference.init_point)
          : preference.init_point,
      },
    }
  }

  async updatePayment(input: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
    const data = (input.data ?? {}) as SessionData
    const amount = toNumber(input.amount)
    if (data.preference_id && (data.amount !== amount || data.currency_code !== input.currency_code)) {
      await this.client_.updatePreference(
        data.preference_id,
        this.preferenceInput(data, amount, input.currency_code, input.context?.customer?.email)
      )
    }
    return { status: "pending", data: { ...data, amount, currency_code: input.currency_code } }
  }

  private async paymentsOf(data: SessionData | undefined): Promise<MpPayment[]> {
    if (!data?.external_reference) {
      return []
    }
    return this.client_.searchPayments(data.external_reference)
  }

  async getPaymentStatus(input: GetPaymentStatusInput): Promise<GetPaymentStatusOutput> {
    const payments = await this.paymentsOf(input.data as SessionData)
    return { status: payments.length ? sessionStatusFor(payments) : "pending" }
  }

  async authorizePayment(input: AuthorizePaymentInput): Promise<AuthorizePaymentOutput> {
    const data = (input.data ?? {}) as SessionData
    const payments = await this.paymentsOf(data)
    const approved = approvedPayment(payments)
    if (approved) {
      const expected = data.amount
      if (expected !== undefined && Math.abs(toNumber(approved.transaction_amount) - expected) > 0.009) {
        throw new MedusaError(
          MedusaError.Types.UNEXPECTED_STATE,
          "El monto pagado en Mercado Pago no coincide con el del pedido."
        )
      }
      return { status: "captured", data: { ...data, payment_id: String(approved.id) } }
    }
    return { status: payments.length ? sessionStatusFor(payments) : "requires_more", data }
  }

  async capturePayment(input: CapturePaymentInput): Promise<CapturePaymentOutput> {
    // Checkout Pro acredita el pago al aprobarse: no hay un paso de captura aparte
    return { data: input.data }
  }

  async refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    const data = (input.data ?? {}) as SessionData
    if (!data.payment_id) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "El pedido no tiene un pago de Mercado Pago para devolver.")
    }
    await this.client_.refund(data.payment_id, toNumber(input.amount))
    return { data }
  }

  async cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput> {
    const data = (input.data ?? {}) as SessionData
    const pending = (await this.paymentsOf(data)).filter((p) => p.status === "pending" || p.status === "in_process")
    for (const payment of pending) {
      await this.client_.cancelPayment(payment.id)
    }
    return { data }
  }

  async deletePayment(input: DeletePaymentInput): Promise<DeletePaymentOutput> {
    return { data: input.data }
  }

  async retrievePayment(input: RetrievePaymentInput): Promise<RetrievePaymentOutput> {
    const data = (input.data ?? {}) as SessionData
    if (data.payment_id) {
      return { data: { ...data, payment: await this.client_.getPayment(data.payment_id) } }
    }
    return { data }
  }

  /**
   * Notificacion de Mercado Pago: trae solo el id del pago. Se consulta el
   * pago a la API (no se confia en el contenido de la notificacion) y se
   * traduce a la accion de Medusa sobre la sesion de pago.
   */
  async getWebhookActionAndData(payload: ProviderWebhookPayload["payload"]): Promise<WebhookActionResult> {
    const body = (payload.data ?? {}) as { type?: string; topic?: string; data?: { id?: string | number } }
    const type = body.type ?? body.topic
    const paymentId = body.data?.id
    if (type !== "payment" || !paymentId) {
      return { action: "not_supported" }
    }

    const secret = this.options_.webhookSecret
    // En produccion un aviso sin firma verificable no se procesa
    if (!secret && process.env.NODE_ENV === "production") {
      return { action: "not_supported" }
    }
    if (secret) {
      const valid = verifySignature({
        secret,
        signatureHeader: payload.headers["x-signature"] as string | undefined,
        requestId: payload.headers["x-request-id"] as string | undefined,
        dataId: String(paymentId),
      })
      if (!valid) {
        return { action: "not_supported" }
      }
    }

    const payment = await this.client_.getPayment(paymentId)
    if (!payment.external_reference) {
      return { action: "not_supported" }
    }
    const data = { session_id: payment.external_reference, amount: toNumber(payment.transaction_amount) }
    switch (sessionStatusFor([payment])) {
      case "captured":
        return { action: "captured", data }
      case "pending":
        return { action: "pending", data }
      default:
        return { action: payment.status === "rejected" || payment.status === "cancelled" ? "failed" : "requires_more", data }
    }
  }
}

export default MercadoPagoProviderService
