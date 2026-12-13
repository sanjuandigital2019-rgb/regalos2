import "server-only"

import { createHmac } from "crypto"
import { headers } from "next/headers"

/**
 * La tienda llama al backend desde su servidor, así que sin esto todos los
 * visitantes parecerían uno solo y compartirían el límite de uso de la IA.
 * Se reenvía la IP del visitante firmada con STOREFRONT_SHARED_SECRET (la misma
 * clave que tiene el backend): así el backend sabe que la mandó la tienda y no
 * alguien que inventó el encabezado.
 */
export async function clientIpHeaders(): Promise<Record<string, string>> {
  const secret = process.env.STOREFRONT_SHARED_SECRET
  if (!secret) {
    return {}
  }
  try {
    const h = await headers()
    // En Vercel x-real-ip la pone la plataforma; x-forwarded-for puede traer valores del cliente
    const ip = (h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",").pop() || "").trim()
    if (!ip || ip.length > 64) {
      return {}
    }
    const signature = createHmac("sha256", secret).update(`visitor:${ip}`).digest("hex")
    return { "x-visitor-ip": ip, "x-visitor-signature": signature }
  } catch {
    return {}
  }
}
