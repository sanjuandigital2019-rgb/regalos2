import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { activateDeliveryRateWorkflow } from "../../../../../../workflows/settings"

/** POST /admin/delivery-settings/rates/:id/activate: pasa a ser la tarifa que cotiza. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { result } = await activateDeliveryRateWorkflow(req.scope).run({ input: { id: req.params.id } })
  res.json({ rate: result })
}
