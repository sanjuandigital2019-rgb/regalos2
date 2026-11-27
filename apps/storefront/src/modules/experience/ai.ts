"use client"

/**
 * Pedidos a Chispita (DeepSeek). Si la IA no está configurada o no responde, se usan textos
 * propios para que la experiencia nunca se corte.
 */

export type Tone = "emotiva" | "divertida" | "corta"

async function call<T>(body: Record<string, unknown>): Promise<T | null> {
  try {
    const res = await fetch("/api/chispa", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
    if (!res.ok) return null
    const data = (await res.json()) as T & { fallback?: boolean }
    return data.fallback ? null : data
  } catch {
    return null
  }
}

const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]

const WRITE_FALLBACK: Record<Tone, ((to: string) => string)[]> = {
  emotiva: [
    (to) => `${to ? `${to}, ` : ""}hay personas que hacen que los días comunes se sientan especiales, y vos sos una de ellas. Este regalo es una forma chiquita de decirte gracias por estar, por escuchar y por ser como sos. Que lo disfrutes tanto como yo disfruté elegirlo.`,
    (to) => `${to ? `${to}: ` : ""}no hace falta una fecha para recordarte lo importante que sos. Abrí esta caja despacito, que adentro va un poco de todo lo que te quiero. Gracias por cada momento compartido.`,
  ],
  divertida: [
    (to) => `${to ? `${to}, ` : ""}te iba a escribir algo profundo, pero me distraje eligiendo regalos. Conclusión: te los merecés todos. Disfrutalos sin culpa y acordate de compartir (aunque sea un poquito).`,
    (to) => `Atención${to ? `, ${to}` : ""}: esta caja contiene altas dosis de cariño. Efectos secundarios: sonrisas espontáneas y ganas de abrazarme. Usar sin moderación.`,
  ],
  corta: [
    (to) => `${to ? `${to}, ` : ""}gracias por estar siempre. Esto es para vos.`,
    (to) => `Para alguien que se merece lo mejor${to ? `: ${to}` : ""}. Con todo mi cariño.`,
  ],
}

export async function writeLetter(opts: { to: string; from: string; tone: Tone; items: string[]; occasion?: string }): Promise<{ text: string; ai: boolean }> {
  const r = await call<{ text: string }>({ task: "escribir", ...opts })
  if (r?.text) return { text: r.text, ai: true }
  return { text: pick(WRITE_FALLBACK[opts.tone])(opts.to.trim()), ai: false }
}

export async function improveLetter(opts: { text: string; to: string; tone: Tone }): Promise<{ text: string; ai: boolean }> {
  const r = await call<{ text: string }>({ task: "mejorar", ...opts })
  if (r?.text) return { text: r.text, ai: true }
  // Sin IA: se ordena el texto (mayúscula, puntos, espacios) y se le suma un cierre cálido
  let t = opts.text.trim().replace(/\s+/g, " ")
  t = t.charAt(0).toUpperCase() + t.slice(1)
  if (!/[.!?]$/.test(t)) t += "."
  const closings: Record<Tone, string[]> = {
    emotiva: ["Gracias por ser parte de mi vida.", "Que este regalo te acompañe en los días lindos y en los otros también."],
    divertida: ["Y si no te gusta, igual ya no se devuelve.", "Disfrutalo, que lo elegí con mucho amor (y un poco de ayuda)."],
    corta: ["Con cariño.", "Para vos, de corazón."],
  }
  return { text: `${t} ${pick(closings[opts.tone])}`, ai: false }
}

export async function analyze(summary: unknown): Promise<string[] | null> {
  const r = await call<{ insights: string[] }>({ task: "analisis", summary })
  return r?.insights ?? null
}

export async function ask(question: string, summary: unknown): Promise<string | null> {
  const r = await call<{ answer: string }>({ task: "pregunta", question, summary })
  return r?.answer ?? null
}
