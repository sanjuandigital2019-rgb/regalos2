import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { adjustStockWorkflow } from "../../../../workflows/stock/adjust-stock"
import { AdminAdjustStockType } from "../validators"

/** POST /admin/stock/adjust: ingreso o ajuste de stock en un punto. */
export async function POST(req: AuthenticatedMedusaRequest<AdminAdjustStockType>, res: MedusaResponse) {
  const { result } = await adjustStockWorkflow(req.scope).run({
    input: { ...req.validatedBody, actor_id: req.auth_context.actor_id },
  })
  res.json({ movements: result })
}
