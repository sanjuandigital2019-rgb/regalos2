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

export type Category = "amor" | "amistad" | "trabajo"

/** Frases propias por categoría y tono, por si la IA no responde */
const WRITE_FALLBACK: Record<Category, Record<Tone, ((to: string) => string)[]>> = {
  amor: {
    emotiva: [
      (to) => `${to ? `${to}, ` : ""}cada día a tu lado es mi lugar favorito en el mundo. Este regalo es una forma chiquita de decirte todo lo que siento y a veces no me sale en palabras. Gracias por elegirme, por cuidarme y por hacer que todo sea más lindo.`,
      (to) => `${to ? `${to}: ` : ""}si pudiera guardar en una caja todo lo que me hacés sentir, no alcanzaría ninguna. Empiezo por esta. Te amo.`,
    ],
    corta: [(to) => `${to ? `${to}, ` : ""}sos mi mejor casualidad. Te amo.`, (to) => `Para ${to || "vos"}, que hacés todo más lindo. Con todo mi amor.`],
    divertida: [
      (to) => `${to ? `${to}, ` : ""}te elegiría otra vez, incluso sabiendo que me robás la frazada. Este regalo es para compensar los ronquidos que no admitís.`,
      (to) => `Aviso oficial${to ? ` para ${to}` : ""}: seguís siendo mi persona favorita. Este regalo es la prueba (y el soborno para el próximo mimo).`,
    ],
  },
  amistad: {
    emotiva: [
      (to) => `${to ? `${to}, ` : ""}hay personas que hacen que los días comunes se sientan especiales, y vos sos una de ellas. Gracias por estar, por escuchar y por ser como sos. Que lo disfrutes tanto como yo disfruté elegirlo.`,
      (to) => `${to ? `${to}: ` : ""}una amistad como la nuestra no se encuentra en cualquier esquina. Gracias por cada charla, cada risa y cada vez que estuviste. Esto es para vos.`,
    ],
    corta: [(to) => `${to ? `${to}, ` : ""}gracias por estar siempre. Esto es para vos.`, (to) => `Para ${to || "vos"}, que sos familia elegida.`],
    divertida: [
      (to) => `${to ? `${to}, ` : ""}te iba a escribir algo profundo, pero me distraje eligiendo regalos. Conclusión: te los merecés todos. Compartí (aunque sea un poquito).`,
      (to) => `Atención${to ? `, ${to}` : ""}: esta caja contiene altas dosis de amistad. Efectos secundarios: sonrisas y ganas de juntarnos. Usar sin moderación.`,
    ],
  },
  trabajo: {
    emotiva: [
      (to) => `${to ? `${to}, ` : ""}trabajar con vos hace que todo sea más fácil y más humano. Gracias por tu compromiso, tu buena energía y por estar siempre para dar una mano. Este es un pequeño reconocimiento.`,
      (to) => `${to ? `${to}: ` : ""}gracias por todo lo que aportás al equipo, día a día. Que este regalo te acompañe en una pausa merecida.`,
    ],
    corta: [(to) => `${to ? `${to}, ` : ""}gracias por tu gran trabajo. ¡Felicitaciones!`, (to) => `Para ${to || "vos"}, con reconocimiento y aprecio.`],
    divertida: [
      (to) => `${to ? `${to}, ` : ""}como no podemos regalarte más horas de sueño, te mandamos esto. ¡Gracias por bancarnos todos los días!`,
      (to) => `Reunión urgente${to ? ` con ${to}` : ""}: único tema del día, disfrutar este regalo. No hace falta minuta.`,
    ],
  },
}

export async function writeLetter(opts: { to: string; from: string; tone: Tone; category: Category; items: string[] }): Promise<{ text: string; ai: boolean }> {
  const r = await call<{ text: string }>({ task: "escribir", ...opts })
  if (r?.text) return { text: r.text, ai: true }
  return { text: pick(WRITE_FALLBACK[opts.category][opts.tone])(opts.to.trim()), ai: false }
}

export async function improveLetter(opts: { text: string; to: string; tone: Tone; category: Category }): Promise<{ text: string; ai: boolean }> {
  const r = await call<{ text: string }>({ task: "mejorar", ...opts })
  if (r?.text) return { text: r.text, ai: true }
  // Sin IA: se ordena el texto (mayúscula, puntos, espacios) y se le suma un cierre cálido
  let t = opts.text.trim().replace(/\s+/g, " ")
  t = t.charAt(0).toUpperCase() + t.slice(1)
  if (!/[.!?]$/.test(t)) t += "."
  const closings: Record<Tone, string[]> = {
    emotiva: [opts.category === "trabajo" ? "Gracias por todo lo que das cada día." : "Gracias por ser parte de mi vida.", "Que este regalo te acompañe en los días lindos y en los otros también."],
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
