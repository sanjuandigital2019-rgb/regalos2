"use server"

import { revalidatePath } from "next/cache"

import { sdk } from "@lib/config"
import { getAuthHeaders } from "./cookies"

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
  const headers = { ...(await getAuthHeaders()) }
  try {
    const { recipients } = await sdk.client.fetch<{ recipients: Recipient[] }>(
      "/store/customers/me/recipients",
      { headers, cache: "no-store" }
    )
    return recipients
  } catch {
    return []
  }
}

const KIND_LABELS = { birthday: "Cumpleaños", anniversary: "Aniversario", other: "Fecha especial" } as const

const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

/** Lee el formulario de una persona. Devuelve el cuerpo para la API o el error para mostrar. */
function readForm(formData: FormData): { error: string } | { body: Record<string, unknown>; date: Record<string, unknown> } {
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
export async function createRecipientAction(
  _state: string | null,
  formData: FormData
): Promise<string | null> {
  const form = readForm(formData)
  if ("error" in form) return form.error

  const headers = { ...(await getAuthHeaders()) }
  try {
    await sdk.client.fetch("/store/customers/me/recipients", {
      method: "POST",
      headers,
      body: { ...form.body, dates: [form.date] },
    })
  } catch {
    return "No pudimos guardarla. Probá de nuevo."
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
    ...others.map(({ id, kind, label, month, day, remind_days_before }) => ({ id, kind, label, month, day, remind_days_before })),
  ]

  const headers = { ...(await getAuthHeaders()) }
  try {
    await sdk.client.fetch(`/store/customers/me/recipients/${person.id}`, {
      method: "POST",
      headers,
      body: { ...form.body, dates },
    })
  } catch {
    return "No pudimos guardar los cambios. Probá de nuevo."
  }
  revalidatePath("/[countryCode]/account/personas", "page")
  return null
}

export async function deleteRecipientAction(id: string) {
  const headers = { ...(await getAuthHeaders()) }
  await sdk.client.fetch(`/store/customers/me/recipients/${id}`, { method: "DELETE", headers })
  revalidatePath("/[countryCode]/account/personas", "page")
}
