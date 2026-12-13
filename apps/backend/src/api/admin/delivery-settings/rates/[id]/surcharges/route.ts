import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { rateSurchargeWorkflows } from "../../../../../../workflows/settings"
import { AdminCreateSurchargeType } from "../../../validators"

/** POST /admin/delivery-settings/rates/:id/surcharges: agrega un recargo a la tarifa. */
export async function POST(req: AuthenticatedMedusaRequest<AdminCreateSurchargeType>, res: MedusaResponse) {
  const { result } = await rateSurchargeWorkflows.create(req.scope).run({
    input: { ...req.validatedBody, rate_id: req.params.id },
  })
  res.status(201).json({ surcharge: result })
}
