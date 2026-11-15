import { Logger, ProviderSendNotificationDTO, ProviderSendNotificationResultsDTO } from "@medusajs/framework/types"
import { AbstractNotificationProviderService, MedusaError } from "@medusajs/framework/utils"
import {
  DeliveredEmailData,
  OrderEmailData,
  ReminderEmailData,
  renderGiftReminder,
  renderOrderDelivered,
  renderOrderPlaced,
  renderOrderThanks,
  ThanksEmailData,
} from "./templates"

export type ResendOptions = {
  apiKey: string
  /** Remitente verificado en Resend: "Regalos <pedidos@midominio.com>" */
  from: string
}

/** Envio de emails con Resend (https://resend.com). */
class ResendNotificationProviderService extends AbstractNotificationProviderService {
  static identifier = "resend"

  protected readonly options_: ResendOptions
  protected readonly logger_: Logger

  static validateOptions(options: ResendOptions) {
    if (!options?.apiKey || !options?.from) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Faltan RESEND_API_KEY y RESEND_FROM para enviar emails.")
    }
  }

  constructor({ logger }: { logger: Logger }, options: ResendOptions) {
    super()
    this.options_ = options
    this.logger_ = logger
  }

  async send(notification: ProviderSendNotificationDTO): Promise<ProviderSendNotificationResultsDTO> {
    let email
    if (notification.template === "order-placed") {
      email = renderOrderPlaced(notification.data as unknown as OrderEmailData)
    } else if (notification.template === "gift-reminder") {
      email = renderGiftReminder(notification.data as unknown as ReminderEmailData)
    } else if (notification.template === "order-delivered") {
      email = renderOrderDelivered(notification.data as unknown as DeliveredEmailData)
    } else if (notification.template === "order-thanks") {
      email = renderOrderThanks(notification.data as unknown as ThanksEmailData)
    } else {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, `Plantilla de email desconocida: ${notification.template}`)
    }
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${this.options_.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: notification.from ?? this.options_.from,
        to: [notification.to],
        subject: email.subject,
        html: email.html,
        text: email.text,
      }),
    })
    const json = (await response.json().catch(() => ({}))) as { id?: string; message?: string }
    if (!response.ok) {
      this.logger_.error(`Resend respondió ${response.status}: ${json.message ?? ""}`)
      throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `No se pudo enviar el email (${response.status}).`)
    }
    return { id: json.id }
  }
}

export default ResendNotificationProviderService
