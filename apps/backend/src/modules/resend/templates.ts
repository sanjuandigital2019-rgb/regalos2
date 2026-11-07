export type OrderEmailData = {
  display_id: number | string
  currency_code: string
  total: number
  customer_name?: string | null
  /** Lineas del pedido; las de una caja llevan el mensaje de la tarjeta */
  items: { title: string; quantity: number; unit_price: number; gift_message?: string | null }[]
  shipping_total?: number
  delivery?: { address?: string | null; date?: string | null; window?: string | null } | null
  storefront_url?: string
}

export type Email = { subject: string; html: string; text: string }

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")

const money = (amount: number, currency: string) =>
  new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: currency.toUpperCase(),
    maximumFractionDigits: currency.toLowerCase() === "ars" ? 0 : 2,
  }).format(amount)

/** Email de confirmacion de un pedido nuevo. Todo texto del cliente se escapa. */
export function renderOrderPlaced(data: OrderEmailData): Email {
  const name = data.customer_name?.trim()
  const greeting = name ? `Hola ${name}` : "Hola"
  const rows = data.items
    .map(
      (i) =>
        `<tr><td style="padding:6px 0">${escapeHtml(i.title)}${
          i.gift_message ? `<br><em style="color:#6b7280">Mensaje: “${escapeHtml(i.gift_message)}”</em>` : ""
        }</td><td style="padding:6px 8px;text-align:right">× ${i.quantity}</td><td style="padding:6px 0;text-align:right">${money(
          i.unit_price * i.quantity,
          data.currency_code
        )}</td></tr>`
    )
    .join("")
  const delivery = data.delivery
    ? `<p><strong>Entrega:</strong> ${[data.delivery.address, data.delivery.date, data.delivery.window]
        .filter(Boolean)
        .map((v) => escapeHtml(String(v)))
        .join(" · ")}</p>`
    : ""
  const link = data.storefront_url
    ? `<p><a href="${escapeHtml(data.storefront_url)}">Volver a la tienda</a></p>`
    : ""

  const html = `<!doctype html><html lang="es"><body style="font-family:Arial,sans-serif;color:#111827;max-width:560px;margin:0 auto;padding:16px">
<h1 style="font-size:20px">¡Gracias por tu compra!</h1>
<p>${escapeHtml(greeting)}, recibimos tu pedido <strong>#${escapeHtml(String(data.display_id))}</strong> y ya lo estamos preparando.</p>
<table style="width:100%;border-collapse:collapse;border-top:1px solid #e5e7eb;border-bottom:1px solid #e5e7eb">${rows}</table>
<p style="text-align:right"><strong>Total: ${money(data.total, data.currency_code)}</strong>${
    data.shipping_total !== undefined ? `<br><span style="color:#6b7280">Incluye envío ${money(data.shipping_total, data.currency_code)} e IVA</span>` : ""
  }</p>
${delivery}${link}
</body></html>`

  const text = [
    `${greeting}, recibimos tu pedido #${data.display_id} y ya lo estamos preparando.`,
    "",
    ...data.items.map(
      (i) => `- ${i.title} × ${i.quantity}: ${money(i.unit_price * i.quantity, data.currency_code)}${i.gift_message ? ` (Mensaje: "${i.gift_message}")` : ""}`
    ),
    "",
    `Total: ${money(data.total, data.currency_code)}`,
  ].join("\n")

  return { subject: `Recibimos tu pedido #${data.display_id}`, html, text }
}

export type ReminderEmailData = {
  customer_name?: string | null
  recipient_name: string
  label: string
  days_until: number
  date_text: string
  suggestions_url?: string
}

/** Email que avisa de una fecha importante que se acerca. */
export function renderGiftReminder(data: ReminderEmailData): Email {
  const when =
    data.days_until === 0 ? "es hoy" : data.days_until === 1 ? "es mañana" : `es en ${data.days_until} días (${data.date_text})`
  const name = data.customer_name?.trim()
  const subject = `${data.label} de ${data.recipient_name} ${when}`
  const link = data.suggestions_url ? `${data.suggestions_url}/asistente` : null
  const html = `<div style="font-family:system-ui,sans-serif;max-width:520px;margin:auto;color:#14181b">
<h2 style="font-weight:500">${escapeHtml(name ? `Hola ${name}` : "Hola")}</h2>
<p>${escapeHtml(data.label)} de <strong>${escapeHtml(data.recipient_name)}</strong> ${escapeHtml(when)}.</p>
<p>Todavía estás a tiempo de elegir un regalo.</p>${
    link ? `<p><a href="${escapeHtml(link)}" style="color:#6e1f30">Ver sugerencias</a></p>` : ""
  }</div>`
  const text = `${name ? `Hola ${name}` : "Hola"}. ${data.label} de ${data.recipient_name} ${when}.${link ? ` Mirá sugerencias en ${link}` : ""}`
  return { subject, html, text }
}
