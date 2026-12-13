import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"

import { roleOf, ROLE_LABELS } from "../../../lib/admin-roles"

/** GET /admin/team: usuarios del panel con su rol. Solo para administradores. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const users = await req.scope.resolve(Modules.USER).listUsers(
    {},
    { select: ["id", "email", "first_name", "last_name", "metadata", "created_at"], order: { email: "ASC" } }
  )
  res.json({
    users: users.map((u) => {
      const role = roleOf(u.metadata)
      return {
        id: u.id,
        email: u.email,
        first_name: u.first_name,
        last_name: u.last_name,
        role,
        role_label: ROLE_LABELS[role],
        is_me: u.id === req.auth_context.actor_id,
      }
    }),
  })
}
