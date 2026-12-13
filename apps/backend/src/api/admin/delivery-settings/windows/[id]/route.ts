import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { deliveryWindowWorkflows } from "../../../../../workflows/settings"
import { AdminUpdateWindowType } from "../../validators"

/** POST /admin/delivery-settings/windows/:id: cambia una franja. */
export async function POST(req: AuthenticatedMedusaRequest<AdminUpdateWindowType>, res: MedusaResponse) {
  const { result } = await deliveryWindowWorkflows.update(req.scope).run({
    input: { id: req.params.id, ...req.validatedBody },
  })
  res.json({ window: result })
}

/** DELETE /admin/delivery-settings/windows/:id: las entregas ya programadas conservan su horario. */
export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { result } = await deliveryWindowWorkflows.remove(req.scope).run({ input: { id: req.params.id } })
  res.json(result)
}
