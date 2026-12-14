"use server"

import { revalidatePath } from "next/cache"

import { currentCustomer } from "@server/auth/current"
import { createRecipient, deleteRecipient, listRecipients as list, updateRecipient } from "@server/account/profile"
import { db } from "@server/db"
import { errorMessage } from "@server/http/errors"

export type ImportantDate = {
  id: string
  kind: "birthday" | "anniversary" | "other"
  label: string
  month: number
  day: number
  remind_days_before: number
}

export type Recipient = {
  id: string
  name: string
  relationship: string | null
  age_range: string | null
  interests: string[]
  important_dates: ImportantDate[]
}

export async function listRecipients(): Promise<Recipient[]> {
  const customer = await currentCustomer()
  if (!customer) return []
  return list(db(), customer.id)
}

const KIND_LABELS = { birthday: "Cumpleaños", anniversary: "Aniversario", other: "Fecha especial" } as const

const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

/** Lee el formulario de una persona. Devuelve el cuerpo para la API o el error para mostrar. */
function readForm(
  formData: FormData
): { error: string } | { body: Record<string, unknown>; date: Record<string, unknown> } {
  const name = String(formData.get("name") ?? "").trim()
  const day = Number(formData.get("day"))
  const month = Number(formData.get("month"))
  const kind = String(formData.get("kind") ?? "birthday") as keyof typeof KIND_LABELS
  if (!name) return { error: "Escribí el nombre de la persona." }
  if (!month || month < 1 || month > 12 || !day || day < 1 || day > DAYS_IN_MONTH[month - 1]) {
    return { error: "Elegí un día que exista en ese mes." }
  }
  if (!(kind in KIND_LABELS)) return { error: "Elegí qué fecha es." }
  return {
    body: {
      name,
      relationship: String(formData.get("relationship") ?? "").trim() || null,
      age_range: String(formData.get("age_range") ?? "") || null,
      interests: formData.getAll("gusto").map(String),
    },
    date: {
      kind,
      label: KIND_LABELS[kind],
      month,
      day,
      remind_days_before: [3, 7, 14].includes(Number(formData.get("remind"))) ? Number(formData.get("remind")) : 7,
    },
  }
}

/** Guarda una persona con una fecha. Devuelve un texto si algo no es valido. */
export async function createRecipientAction(_state: string | null, formData: FormData): Promise<string | null> {
  const form = readForm(formData)
  if ("error" in form) return form.error

  const customer = await currentCustomer()
  if (!customer) return "Ingresá a tu cuenta para guardar personas."
  try {
    await createRecipient(db(), customer.id, { ...form.body, dates: [form.date] } as never)
  } catch (e) {
    return errorMessage(e, "No pudimos guardarla. Probá de nuevo.")
  }
  revalidatePath("/[countryCode]/account/personas", "page")
  return null
}

/**
 * Cambia una persona. El formulario edita su primera fecha; las demas (si las
 * tiene) se mantienen como estan.
 */
export async function updateRecipientAction(
  person: Pick<Recipient, "id" | "important_dates">,
  _state: string | null,
  formData: FormData
): Promise<string | null> {
  const form = readForm(formData)
  if ("error" in form) return form.error
  const [first, ...others] = person.important_dates
  const dates = [
    { ...(first ? { id: first.id } : {}), ...form.date },
    ...others.map(({ id, kind, label, month, day, remind_days_before }) => ({
      id,
      kind,
      label,
      month,
      day,
      remind_days_before,
    })),
  ]

  const customer = await currentCustomer()
  if (!customer) return "Ingresá a tu cuenta para guardar personas."
  try {
    await updateRecipient(db(), customer.id, String(person.id), { ...form.body, dates } as never)
  } catch (e) {
    return errorMessage(e, "No pudimos guardar los cambios. Probá de nuevo.")
  }
  revalidatePath("/[countryCode]/account/personas", "page")
  return null
}

export async function deleteRecipientAction(id: string) {
  const customer = await currentCustomer()
  if (!customer) return
  await deleteRecipient(db(), customer.id, String(id))
  revalidatePath("/[countryCode]/account/personas", "page")
}
