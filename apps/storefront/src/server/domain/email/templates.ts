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
        }</td><td style="padding:6px 8px;text-align:right">× ${
          i.quantity
        }</td><td style="padding:6px 0;text-align:right">${money(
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
  const link = data.storefront_url ? `<p><a href="${escapeHtml(data.storefront_url)}">Volver a la tienda</a></p>` : ""

  const html = `<!doctype html><html lang="es"><body style="font-family:Arial,sans-serif;color:#111827;max-width:560px;margin:0 auto;padding:16px">
<h1 style="font-size:20px">¡Gracias por tu compra!</h1>
<p>${escapeHtml(greeting)}, recibimos tu pedido <strong>#${escapeHtml(
    String(data.display_id)
  )}</strong> y ya lo estamos preparando.</p>
<table style="width:100%;border-collapse:collapse;border-top:1px solid #e5e7eb;border-bottom:1px solid #e5e7eb">${rows}</table>
<p style="text-align:right"><strong>Total: ${money(data.total, data.currency_code)}</strong>${
    data.shipping_total !== undefined
      ? `<br><span style="color:#6b7280">Incluye envío ${money(data.shipping_total, data.currency_code)}</span>`
      : ""
  }</p>
${delivery}${link}
</body></html>`

  const text = [
    `${greeting}, recibimos tu pedido #${data.display_id} y ya lo estamos preparando.`,
    "",
    ...data.items.map(
      (i) =>
        `- ${i.title} × ${i.quantity}: ${money(i.unit_price * i.quantity, data.currency_code)}${
          i.gift_message ? ` (Mensaje: "${i.gift_message}")` : ""
        }`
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
    data.days_until === 0
      ? "es hoy"
      : data.days_until === 1
      ? "es mañana"
      : `es en ${data.days_until} días (${data.date_text})`
  const name = data.customer_name?.trim()
  const subject = `${data.label} de ${data.recipient_name} ${when}`
  const link = data.suggestions_url ? `${data.suggestions_url}/asistente` : null
  const html = `<div style="font-family:system-ui,sans-serif;max-width:520px;margin:auto;color:#14181b">
<h2 style="font-weight:500">${escapeHtml(name ? `Hola ${name}` : "Hola")}</h2>
<p>${escapeHtml(data.label)} de <strong>${escapeHtml(data.recipient_name)}</strong> ${escapeHtml(when)}.</p>
<p>Todavía estás a tiempo de elegir un regalo.</p>${
    link ? `<p><a href="${escapeHtml(link)}" style="color:#1e6b45">Ver sugerencias</a></p>` : ""
  }</div>`
  const text = `${name ? `Hola ${name}` : "Hola"}. ${data.label} de ${data.recipient_name} ${when}.${
    link ? ` Mirá sugerencias en ${link}` : ""
  }`
  return { subject, html, text }
}

const wrap = (
  inner: string
) => `<!doctype html><html lang="es"><body style="margin:0;background:#f5f7f2;font-family:Arial,sans-serif;color:#13201a">
<div style="max-width:540px;margin:0 auto;padding:24px 16px">
<p style="font-size:22px;font-weight:800;letter-spacing:-.02em;margin:0 0 16px">Regalar<span style="color:#1e6b45">IA</span></p>
<div style="background:#ffffff;border-radius:16px;padding:24px">${inner}</div>
<p style="font-size:12px;color:#56635c;text-align:center;margin-top:16px">Regalar bien, sin complicaciones.</p>
</div></body></html>`

const button = (url: string, label: string) =>
  `<p style="margin:20px 0 0"><a href="${escapeHtml(
    url
  )}" style="display:inline-block;background:#1e6b45;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 24px;border-radius:999px">${escapeHtml(
    label
  )}</a></p>`

export type DeliveredEmailData = {
  display_id: number | string
  customer_name?: string | null
  recipient_name?: string | null
  storefront_url?: string
}

/** Avisa al comprador que su regalo llegó a destino. */
export function renderOrderDelivered(data: DeliveredEmailData): Email {
  const name = data.customer_name?.trim()
  const hello = name ? `Hola ${name}` : "Hola"
  const who = data.recipient_name?.trim()
  const line = who ? `Tu regalo para ${who} ya llegó a destino.` : "Tu regalo ya llegó a destino."
  const html = wrap(
    `<h1 style="font-size:22px;margin:0 0 12px">¡Tu regalo llegó!</h1>
<p>${escapeHtml(hello)}. ${escapeHtml(line)} Es el pedido <strong>#${escapeHtml(String(data.display_id))}</strong>.</p>
<p>Si te dejó la persona que lo recibió con una sonrisa, ya cumplimos.</p>${
      data.storefront_url ? button(`${data.storefront_url}/ar`, "Volver a RegalarIA") : ""
    }`
  )
  const text = `${hello}. ${line} Es el pedido #${data.display_id}.`
  return { subject: `Tu regalo llegó (pedido #${data.display_id})`, html, text }
}

export type ThanksEmailData = {
  display_id: number | string
  customer_name?: string | null
  /** Es su primera compra: se suma la bienvenida a RegalarIA */
  welcome?: boolean
  storefront_url?: string
}

/** Agradecimiento por la compra, 24 horas después. En la primera compra incluye la bienvenida. */
export function renderOrderThanks(data: ThanksEmailData): Email {
  const name = data.customer_name?.trim()
  const hello = name ? `Hola ${name}` : "Hola"
  const welcome = data.welcome
    ? `<div style="background:#e3efe5;border-radius:12px;padding:16px;margin:16px 0">
<p style="margin:0 0 4px;font-weight:700">¡Bienvenido a RegalarIA!</p>
<p style="margin:0">Es tu primera compra con nosotros. Cuando quieras otro regalo, contanos para quién es y te ayudamos a elegir, sin complicaciones.</p></div>`
    : ""
  const html = wrap(
    `<h1 style="font-size:22px;margin:0 0 12px">Gracias por tu compra</h1>
<p>${escapeHtml(hello)}. Gracias por elegirnos para tu pedido <strong>#${escapeHtml(
      String(data.display_id)
    )}</strong>. Nos alegra haber sido parte de tu regalo.</p>${welcome}
<p>Si querés, guardá a las personas importantes y sus fechas en tu cuenta, y te avisamos antes de cada cumpleaños.</p>${
      data.storefront_url ? button(`${data.storefront_url}/ar/asistente`, "Buscar otro regalo") : ""
    }`
  )
  const text = [
    `${hello}. Gracias por tu compra (pedido #${data.display_id}).`,
    data.welcome ? "¡Bienvenido a RegalarIA! Es tu primera compra con nosotros." : "",
    data.storefront_url ? `Buscá otro regalo en ${data.storefront_url}/ar/asistente` : "",
  ]
    .filter(Boolean)
    .join("\n")
  return {
    subject: data.welcome ? "Gracias por tu compra y bienvenido a RegalarIA" : "Gracias por tu compra",
    html,
    text,
  }
}

export type PasswordResetEmailData = { url: string; minutes: number }

/** Email para elegir una contrasena nueva. El link vence y sirve una sola vez. */
export function renderPasswordReset(data: PasswordResetEmailData): Email {
  const url = escapeHtml(data.url)
  return {
    subject: "Elegí una contraseña nueva",
    html: `<p>Hola,</p><p>Pediste cambiar la contraseña de tu cuenta de RegalarIA. Entrá a este link para elegir una nueva:</p><p><a href="${url}">${url}</a></p><p>El link vence en ${data.minutes} minutos y sirve una sola vez. Si no lo pediste vos, ignorá este email: tu contraseña sigue igual.</p>`,
    text: `Hola,\n\nPediste cambiar la contraseña de tu cuenta de RegalarIA. Entrá a este link para elegir una nueva:\n${data.url}\n\nEl link vence en ${data.minutes} minutos y sirve una sola vez. Si no lo pediste vos, ignorá este email.`,
  }
}
