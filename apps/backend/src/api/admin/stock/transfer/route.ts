import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { transferStockWorkflow } from "../../../../workflows/stock/transfer-stock"
import { AdminTransferStockType } from "../validators"

/** POST /admin/stock/transfer: mueve stock disponible entre puntos aliados. */
export async function POST(
  req: AuthenticatedMedusaRequest<AdminTransferStockType>,
  res: MedusaResponse
) {
  const { result } = await transferStockWorkflow(req.scope).run({
    input: { ...req.validatedBody, actor_id: req.auth_context.actor_id },
  })
  res.json({ movements: result })
}
