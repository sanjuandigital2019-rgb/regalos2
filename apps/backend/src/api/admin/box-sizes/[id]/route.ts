import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { deleteBoxSizeWorkflow, updateBoxSizeWorkflow } from "../../../../workflows/box-sizes"
import { AdminUpdateBoxSizeType } from "../validators"

/** POST /admin/box-sizes/:id: cambia reglas, caja vendida o estado. */
export async function POST(req: AuthenticatedMedusaRequest<AdminUpdateBoxSizeType>, res: MedusaResponse) {
  const { result } = await updateBoxSizeWorkflow(req.scope).run({ input: { id: req.params.id, ...req.validatedBody } })
  res.json({ box_size: result })
}

/** DELETE /admin/box-sizes/:id: los pedidos ya hechos no cambian. */
export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { result } = await deleteBoxSizeWorkflow(req.scope).run({ input: { id: req.params.id } })
  res.json(result)
}
