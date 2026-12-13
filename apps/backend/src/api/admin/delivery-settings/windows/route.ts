import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { deliveryWindowWorkflows } from "../../../../workflows/settings"
import { AdminCreateWindowType } from "../validators"

/** POST /admin/delivery-settings/windows: nueva franja de entrega. */
export async function POST(req: AuthenticatedMedusaRequest<AdminCreateWindowType>, res: MedusaResponse) {
  const { result } = await deliveryWindowWorkflows.create(req.scope).run({ input: req.validatedBody })
  res.status(201).json({ window: result })
}
