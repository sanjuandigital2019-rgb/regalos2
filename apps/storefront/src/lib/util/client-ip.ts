import { headers } from "next/headers"

/**
 * La tienda llama al backend desde el servidor de Vercel, así que sin esto todos
 * los visitantes parecerían uno solo y compartirían el límite de uso de la IA.
 * Se reenvía la IP del visitante para que el backend pueda contarlo por separado.
 */
export async function clientIpHeaders(): Promise<Record<string, string>> {
  try {
    const h = await headers()
    const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip")
    return ip ? { "x-forwarded-for": ip } : {}
  } catch {
    return {}
  }
}
