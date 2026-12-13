import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { deliveryRateWorkflows } from "../../../../workflows/settings"
import { AdminCreateRateType } from "../validators"

/** POST /admin/delivery-settings/rates: nueva tarifa (activa solo si no hay otra). */
export async function POST(req: AuthenticatedMedusaRequest<AdminCreateRateType>, res: MedusaResponse) {
  const { result } = await deliveryRateWorkflows.create(req.scope).run({
    input: { currency_code: "ars", ...req.validatedBody },
  })
  res.status(201).json({ rate: result })
}
