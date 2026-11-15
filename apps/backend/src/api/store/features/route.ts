import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { dedicationsEnabled } from "../../../lib/dedication-ai"

/** GET /store/features: qué opciones opcionales tiene activas la tienda (para mostrar u ocultar botones). */
export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  res.json({
    google_login: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    ai: dedicationsEnabled(),
  })
}
