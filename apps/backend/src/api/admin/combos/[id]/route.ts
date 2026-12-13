import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { comboWorkflows } from "../../../../workflows/combos"
import { AdminUpdateComboType } from "../validators"

/** POST /admin/combos/:id: cambia un combo. */
export async function POST(req: AuthenticatedMedusaRequest<AdminUpdateComboType>, res: MedusaResponse) {
  const { result } = await comboWorkflows.update(req.scope).run({ input: { id: req.params.id, ...req.validatedBody } })
  res.json({ combo: result })
}

/** DELETE /admin/combos/:id */
export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { result } = await comboWorkflows.remove(req.scope).run({ input: { id: req.params.id } })
  res.json(result)
}
