import type { Email } from "../domain/email/templates"
import { AppError } from "../errors"

/**
 * Envia un email con Resend (https://resend.com) por su API.
 * Sin RESEND_API_KEY, fuera de produccion, se muestra en la consola del
 * servidor: sirve para probar el flujo en local. En produccion la clave es
 * obligatoria (ver production-env.ts).
 */
export async function sendEmail(to: string, email: Email): Promise<{ id: string | null }> {
  const apiKey = process.env.RESEND_API_KEY
  const from = process.env.RESEND_FROM
  if (!apiKey || !from) {
    if (process.env.NODE_ENV === "production") {
      throw new AppError(AppError.Types.UNEXPECTED_STATE, "El envío de emails no está configurado.")
    }
    console.info(`[email de desarrollo] Para: ${to} | ${email.subject}\n${email.text}`)
    return { id: null }
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(15_000),
    body: JSON.stringify({ from, to: [to], subject: email.subject, html: email.html, text: email.text }),
  })
  const json = (await response.json().catch(() => ({}))) as { id?: string; message?: string }
  if (!response.ok) {
    console.error(`Resend respondió ${response.status}: ${json.message ?? ""}`)
    throw new AppError(AppError.Types.UNEXPECTED_STATE, "No se pudo enviar el email.")
  }
  return { id: json.id ?? null }
}

/** Igual que sendEmail, pero un fallo solo queda en el log: el email nunca frena un pedido. */
export async function sendEmailQuietly(to: string, email: Email): Promise<void> {
  try {
    await sendEmail(to, email)
  } catch (error) {
    console.error(`No se pudo enviar "${email.subject}":`, (error as Error).message)
  }
}
