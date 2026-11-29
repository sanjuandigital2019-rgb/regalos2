import { NextRequest, NextResponse } from "next/server"

/**
 * Chispita con DeepSeek, directo desde la tienda (sirve aunque el backend no esté en línea).
 * Necesita DEEPSEEK_API_KEY en las variables del servidor (en Vercel: Settings → Environment Variables).
 * Sin clave, o si DeepSeek no responde, contesta { fallback: true } y la pantalla usa sus textos propios.
 *
 * Tareas: "escribir" y "mejorar" la dedicatoria, "analisis" y "pregunta" para el panel.
 */

const DEEPSEEK_URL = "https://api.deepseek.com/chat/completions"
const WINDOW_MS = 5 * 60_000
const MAX_PER_WINDOW = 30
const hits = new Map<string, number[]>()

function limited(ip: string) {
  const now = Date.now()
  const list = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS)
  list.push(now)
  hits.set(ip, list)
  if (hits.size > 5000) hits.clear()
  return list.length > MAX_PER_WINDOW
}

const clip = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : "")

const TONES: Record<string, string> = {
  emotiva: "cálido y emotivo, que toque el corazón sin ser cursi",
  divertida: "divertido y cariñoso, con una sonrisa",
  corta: "breve y elegante, de una o dos frases",
  formal: "cordial y respetuoso, para alguien del trabajo",
}

const CATEGORIES: Record<string, string> = {
  amor: "para la pareja o alguien que ama: romántico",
  amistad: "para una amistad: cercano y cálido",
  trabajo: "para alguien del trabajo (colega, jefe, cliente): cordial, sin confianzas excesivas ni romance",
}

const LETTER_RULES = `Escribís dedicatorias para tarjetas de regalo de RegalarIA, una tienda de regalos de San Juan, Argentina.
Reglas:
- Español rioplatense con voseo (vos, tenés, querés). Nada de tú.
- No asumas el género de nadie: evitá palabras como querido/querida, amigo/amiga; usá el nombre o fórmulas neutras.
- Entre 25 y 70 palabras, salvo que el tono pida algo breve.
- Sin emojis, sin hashtags, sin comillas, sin título ni firma: no pongas el nombre de quien la manda al final (la firma la agrega la tarjeta).
- No inventes datos personales que no te dieron.
- Devolvé solo el texto de la dedicatoria.`

async function deepseek(system: string, user: string, maxTokens: number, json = false) {
  const key = process.env.DEEPSEEK_API_KEY
  if (!key) return null
  try {
    const res = await fetch(DEEPSEEK_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(25_000),
      body: JSON.stringify({
        model: process.env.DEEPSEEK_MODEL || "deepseek-flash",
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        max_tokens: maxTokens,
        temperature: 0.9,
        stream: false,
        thinking: { type: "disabled" },
        ...(json ? { response_format: { type: "json_object" } } : {}),
      }),
    })
    if (!res.ok) return null
    const body = (await res.json()) as { choices?: { message?: { content?: string } }[] }
    const text = body.choices?.[0]?.message?.content?.trim()
    return text || null
  } catch {
    return null
  }
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local"
  if (limited(ip)) {
    return NextResponse.json({ error: "Muchos pedidos seguidos. Esperá un minuto y probá de nuevo." }, { status: 429 })
  }
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
  const task = clip(body.task, 20)

  if (task === "escribir" || task === "mejorar") {
    const tone = TONES[clip(body.tone, 20)] ?? TONES.emotiva
    const to = clip(body.to, 60)
    const from = clip(body.from, 60)
    const occasion = clip(body.occasion, 80)
    const category = CATEGORIES[clip(body.category, 20)]
    const items = Array.isArray(body.items) ? body.items.slice(0, 6).map((x) => clip(x, 60)).filter(Boolean) : []
    const text = clip(body.text, 1200)
    const user =
      task === "mejorar"
        ? `Mejorá esta dedicatoria manteniendo lo que la persona quiso decir y sus palabras importantes. Tono: ${tone}.${category ? ` Tipo de mensaje: ${category}.` : ""}${to ? ` Es para ${to}.` : ""}\n\nTexto original:\n${text}`
        : `Escribí una dedicatoria. Tono: ${tone}.${category ? ` Tipo de mensaje: ${category}.` : ""}${to ? ` Es para ${to}.` : ""}${from ? ` La manda ${from}.` : ""}${occasion ? ` Ocasión: ${occasion}.` : ""}${items.length ? ` En la caja va: ${items.join(", ")} (podés mencionarlo sutilmente o no).` : ""}`
    const out = await deepseek(LETTER_RULES, user, 260)
    if (!out) return NextResponse.json({ fallback: true })
    return NextResponse.json({ text: out.replace(/^["«]|["»]$/g, "") })
  }

  if (task === "analisis" || task === "pregunta") {
    const summary = JSON.stringify(body.summary ?? {}).slice(0, 6000)
    const question = clip(body.question, 400)
    const system = `Sos Chispita, la analista de RegalarIA (tienda de regalos con cajas armadas y envío con Todo Envío en San Juan, Argentina).
Hablás en español rioplatense con voseo, claro y concreto, para los dueños del negocio (no técnicos).
Te pasan un resumen de ventas en JSON. Basate solo en esos números; si algo no se puede saber con ellos, decilo.`
    if (task === "analisis") {
      const out = await deepseek(
        `${system}\nRespondé en json con esta forma: {"insights": ["...", "..."]} con 4 a 6 recomendaciones accionables de una o dos frases cada una (horarios, combos, stock, proveedores, fechas que vienen).`,
        `Resumen de ventas:\n${summary}`,
        700,
        true
      )
      if (!out) return NextResponse.json({ fallback: true })
      try {
        const parsed = JSON.parse(out) as { insights?: unknown }
        const insights = Array.isArray(parsed.insights) ? parsed.insights.map((x) => clip(x, 400)).filter(Boolean).slice(0, 6) : []
        return insights.length ? NextResponse.json({ insights }) : NextResponse.json({ fallback: true })
      } catch {
        return NextResponse.json({ fallback: true })
      }
    }
    const out = await deepseek(`${system}\nRespondé en 2 a 5 frases.`, `Resumen de ventas:\n${summary}\n\nPregunta: ${question}`, 400)
    if (!out) return NextResponse.json({ fallback: true })
    return NextResponse.json({ answer: out })
  }

  return NextResponse.json({ error: "Pedido no válido" }, { status: 400 })
}
