import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { GIFTING_MODULE } from "../modules/gifting"
import { dueReminder } from "../modules/gifting/engine/reminders"
import GiftingModuleService from "../modules/gifting/service"

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]

/**
 * Todos los dias a las 9 (hora de Argentina) avisa por email de las fechas
 * importantes que se acercan. Solo marca la fecha como avisada si el email
 * salio, asi que sin emails configurados no se pierde ningun aviso.
 */
export default async function giftRemindersJob(container: MedusaContainer) {
  if (!process.env.RESEND_API_KEY) {
    return
  }
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const notifications = container.resolve(Modules.NOTIFICATION)
  const gifting: GiftingModuleService = container.resolve(GIFTING_MODULE)
  // Hora de Argentina (UTC-3)
  const today = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10)

  const { data: customers } = await query.graph({
    entity: "customer",
    fields: ["id", "email", "first_name", "recipients.name", "recipients.important_dates.*"],
  })

  for (const customer of customers) {
    if (!customer.email) continue
    for (const recipient of customer.recipients ?? []) {
      for (const date of recipient?.important_dates ?? []) {
        if (!date) continue
        const due = dueReminder(date, today)
        if (!due) continue
        const [, month, day] = due.occurrence.split("-").map(Number)
        try {
          await notifications.createNotifications({
            to: customer.email,
            channel: "email",
            template: "gift-reminder",
            data: {
              customer_name: customer.first_name,
              recipient_name: recipient!.name,
              label: date.label,
              days_until: due.days_until,
              date_text: `${day} de ${MONTHS[month - 1]}`,
              suggestions_url: process.env.STOREFRONT_URL ? `${process.env.STOREFRONT_URL}/ar` : undefined,
            },
          })
          await gifting.updateImportantDates({
            id: date.id,
            last_reminded_year: Number(due.occurrence.slice(0, 4)),
          })
        } catch (error) {
          logger.error(`No se pudo enviar el recordatorio de ${recipient!.name}: ${(error as Error).message}`)
        }
      }
    }
  }
}

export const config = {
  name: "gift-reminders",
  // 12:00 UTC = 9:00 en Argentina
  schedule: "0 12 * * *",
}
