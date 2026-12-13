import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { REMIND_DAYS } from "../api/store/customers/me/recipients/validators"
import { localNow } from "../modules/delivery/engine/local-time"
import { GIFTING_MODULE } from "../modules/gifting"
import { dueReminder, upcomingMonthDays } from "../modules/gifting/engine/reminders"
import GiftingModuleService from "../modules/gifting/service"

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]
const BATCH = 200

export type DueReminder = {
  date_id: string
  year: number
  email: string
  customer_name: string | null
  recipient_name: string
  label: string
  days_until: number
  date_text: string
}

type DateRow = {
  id: string
  label: string
  month: number
  day: number
  remind_days_before: number
  last_reminded_year: number | null
  recipient?: { name: string; customer?: { email?: string | null; first_name?: string | null } | null } | null
}

/**
 * Recordatorios que tocan hoy. Le pide a la base solo las fechas de los proximos
 * dias (no todos los clientes) y las recorre por lotes, asi la memoria no crece
 * con la cantidad de clientes.
 */
export async function* dueReminders(container: MedusaContainer, today: string): AsyncGenerator<DueReminder[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const window = upcomingMonthDays(today, Math.max(...REMIND_DAYS))
  for (let skip = 0; ; skip += BATCH) {
    const { data } = await query.graph({
      entity: "important_date",
      fields: [
        "id",
        "label",
        "month",
        "day",
        "remind_days_before",
        "last_reminded_year",
        "recipient.name",
        "recipient.customer.email",
        "recipient.customer.first_name",
      ],
      filters: { $or: window.map(({ month, day }) => ({ month, day })) } as never,
      pagination: { skip, take: BATCH, order: { id: "ASC" } },
    })
    const rows = data as unknown as DateRow[]
    const batch: DueReminder[] = []
    for (const date of rows) {
      const email = date.recipient?.customer?.email
      if (!email || !date.recipient) continue
      const due = dueReminder(date, today)
      if (!due) continue
      const [year, month, day] = due.occurrence.split("-").map(Number)
      batch.push({
        date_id: date.id,
        year,
        email,
        customer_name: date.recipient.customer?.first_name ?? null,
        recipient_name: date.recipient.name,
        label: date.label,
        days_until: due.days_until,
        date_text: `${day} de ${MONTHS[month - 1]}`,
      })
    }
    if (batch.length) yield batch
    if (rows.length < BATCH) return
  }
}

/**
 * Todos los dias a las 9 (hora de Argentina) avisa por email de las fechas
 * importantes que se acercan. Solo marca la fecha como avisada si el email
 * salio, asi que sin emails configurados no se pierde ningun aviso.
 */
export default async function giftRemindersJob(container: MedusaContainer) {
  if (!process.env.RESEND_API_KEY) {
    return
  }
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const notifications = container.resolve(Modules.NOTIFICATION)
  const gifting: GiftingModuleService = container.resolve(GIFTING_MODULE)

  for await (const batch of dueReminders(container, localNow().date)) {
    for (const r of batch) {
      try {
        await notifications.createNotifications({
          to: r.email,
          channel: "email",
          template: "gift-reminder",
          data: {
            customer_name: r.customer_name,
            recipient_name: r.recipient_name,
            label: r.label,
            days_until: r.days_until,
            date_text: r.date_text,
            suggestions_url: process.env.STOREFRONT_URL ? `${process.env.STOREFRONT_URL}/ar` : undefined,
          },
        })
        await gifting.updateImportantDates({ id: r.date_id, last_reminded_year: r.year })
      } catch (error) {
        logger.error(`No se pudo enviar el recordatorio de ${r.recipient_name}: ${(error as Error).message}`)
      }
    }
  }
}

export const config = {
  name: "gift-reminders",
  // 12:00 UTC = 9:00 en Argentina
  schedule: "0 12 * * *",
}
