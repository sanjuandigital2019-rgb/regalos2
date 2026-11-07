import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { setStockThresholdWorkflow } from "../../../../workflows/stock/set-threshold"
import { AdminSetThresholdType } from "../validators"

/**
 * POST /admin/stock/thresholds: minimo y objetivo de reposicion de un item,
 * general (location_id null) o para un punto. Minimo 0 desactiva la alerta.
 */
export async function POST(req: AuthenticatedMedusaRequest<AdminSetThresholdType>, res: MedusaResponse) {
  const { result } = await setStockThresholdWorkflow(req.scope).run({ input: req.validatedBody })
  res.json({ threshold: result })
}
