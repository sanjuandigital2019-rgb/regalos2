import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { deliveryRateWorkflows } from "../../../../../workflows/settings"
import { AdminUpdateRateType } from "../../validators"

/** POST /admin/delivery-settings/rates/:id: cambia los valores de una tarifa. */
export async function POST(req: AuthenticatedMedusaRequest<AdminUpdateRateType>, res: MedusaResponse) {
  const { result } = await deliveryRateWorkflows.update(req.scope).run({
    input: { id: req.params.id, ...req.validatedBody },
  })
  res.json({ rate: result })
}

/** DELETE /admin/delivery-settings/rates/:id: borra una tarifa que no esta activa. */
export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { result } = await deliveryRateWorkflows.remove(req.scope).run({ input: { id: req.params.id } })
  res.json(result)
}
