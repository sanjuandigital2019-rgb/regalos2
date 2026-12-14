import "server-only"

import { headers } from "next/headers"

/**
 * IP del visitante. En Vercel x-real-ip la pone la plataforma; en
 * x-forwarded-for el ultimo valor es el que agrego el proxy (los primeros
 * los puede inventar el cliente).
 */
export async function clientIp(): Promise<string> {
  try {
    const h = await headers()
    const ip = (h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",").pop() || "").trim()
    return ip && ip.length <= 64 ? ip : "desconocida"
  } catch {
    return "desconocida"
  }
}
