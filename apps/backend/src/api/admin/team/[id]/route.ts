import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { setAdminRoleWorkflow } from "../../../../workflows/team/set-admin-role"
import { AdminSetRoleType } from "../validators"

/** POST /admin/team/:id: cambia el rol de un usuario del panel. Solo para administradores. */
export async function POST(req: AuthenticatedMedusaRequest<AdminSetRoleType>, res: MedusaResponse) {
  if (req.params.id === req.auth_context.actor_id && req.validatedBody.role !== "admin") {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "No podés quitarte el rol de administrador a vos mismo.")
  }
  const { result } = await setAdminRoleWorkflow(req.scope).run({
    input: { user_id: req.params.id, role: req.validatedBody.role },
  })
  res.json({ user: result })
}
