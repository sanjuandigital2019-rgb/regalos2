"use server"

import { allowAiCall } from "@server/ai/limits"
import { db } from "@server/db"
import { clientIp } from "@server/http/client-ip"
import { dedicationsEnabled, writeDedication } from "@server/lib/dedication-ai"
import { StoreDedication } from "@server/validators/gifting"

export type DedicationTone = "carinoso" | "divertido" | "emotivo" | "formal"

export type DedicationResult = { message: string } | { error: string }

/** Si la tienda puede escribir dedicatorias con IA (hay clave configurada). */
export async function getDedicationEnabled(): Promise<boolean> {
  return dedicationsEnabled()
}

/** Pide una dedicatoria. Devuelve el error como dato: los errores lanzados no llegan con su mensaje a la pantalla. */
export async function suggestDedication(input: {
  tone: DedicationTone
  about: string
  items: string[]
  /** Lo que ya escribio el cliente: si viene, la IA lo mejora */
  draft?: string
  max_length: number
}): Promise<DedicationResult> {
  if (!dedicationsEnabled()) {
    return { error: "Las dedicatorias con IA no están disponibles ahora. Podés escribirla vos." }
  }
  const parsed = StoreDedication.safeParse({
    tone: input?.tone,
    about: String(input?.about ?? "").trim() || null,
    items: (Array.isArray(input?.items) ? input.items : []).slice(0, 12).map((i) => String(i).slice(0, 80)),
    draft:
      String(input?.draft ?? "")
        .trim()
        .slice(0, 300) || null,
    max_length: Math.min(300, Math.max(60, Number(input?.max_length) || 160)),
  })
  if (!parsed.success) {
    return { error: "Revisá lo que escribiste sobre la persona: es muy largo." }
  }
  try {
    if (!(await allowAiCall(db(), await clientIp()))) {
      return { error: "Pediste varias dedicatorias seguidas. Esperá un momento y probá de nuevo." }
    }
    const body = parsed.data
    const message = await writeDedication({
      tone: body.tone,
      about: body.about ?? null,
      items: body.items ?? [],
      draft: body.draft ?? null,
      max_length: body.max_length,
    })
    return { message }
  } catch (error) {
    console.error("No se pudo escribir la dedicatoria:", (error as Error).message)
    return { error: "No pudimos escribir la dedicatoria. Probá de nuevo." }
  }
}
