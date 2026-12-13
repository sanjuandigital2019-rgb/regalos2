import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { rateSurchargeWorkflows } from "../../../../../workflows/settings"
import { AdminUpdateSurchargeType } from "../../validators"

/** POST /admin/delivery-settings/surcharges/:id: cambia un recargo. */
export async function POST(req: AuthenticatedMedusaRequest<AdminUpdateSurchargeType>, res: MedusaResponse) {
  const { result } = await rateSurchargeWorkflows.update(req.scope).run({
    input: { id: req.params.id, ...req.validatedBody },
  })
  res.json({ surcharge: result })
}

/** DELETE /admin/delivery-settings/surcharges/:id */
export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { result } = await rateSurchargeWorkflows.remove(req.scope).run({ input: { id: req.params.id } })
  res.json(result)
}
