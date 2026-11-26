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

/** Guarda una persona con una fecha. Devuelve un texto si algo no es valido. */
export async function createRecipientAction(
  _state: string | null,
  formData: FormData
): Promise<string | null> {
  const name = String(formData.get("name") ?? "").trim()
  const day = Number(formData.get("day"))
  const month = Number(formData.get("month"))
  const kind = String(formData.get("kind") ?? "birthday") as keyof typeof KIND_LABELS
  if (!name) return "Escribí el nombre de la persona."
  if (!day || day < 1 || day > 31 || !month) return "Elegí el día y el mes."
  if (!(kind in KIND_LABELS)) return "Elegí qué fecha es."

  const headers = { ...(await getAuthHeaders()) }
  try {
    await sdk.client.fetch("/store/customers/me/recipients", {
      method: "POST",
      headers,
      body: {
        name,
        relationship: String(formData.get("relationship") ?? "").trim() || null,
        age_range: String(formData.get("age_range") ?? "") || null,
        interests: formData.getAll("gusto").map(String),
        dates: [
          {
            kind,
            label: KIND_LABELS[kind],
            month,
            day,
            remind_days_before: [3, 7, 14].includes(Number(formData.get("remind")))
              ? Number(formData.get("remind"))
              : 7,
          },
        ],
      },
    })
  } catch {
    return "No pudimos guardarla. Probá de nuevo."
  }
  revalidatePath("/[countryCode]/account/personas", "page")
  return null
}

export async function deleteRecipientAction(id: string) {
  const headers = { ...(await getAuthHeaders()) }
  await sdk.client.fetch(`/store/customers/me/recipients/${id}`, { method: "DELETE", headers })
  revalidatePath("/[countryCode]/account/personas", "page")
}
