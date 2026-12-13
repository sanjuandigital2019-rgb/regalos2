import type {
  AuthenticatedMedusaRequest,
  MedusaNextFunction,
  MedusaResponse,
} from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"

import { GUARDIAN_DENIED_MESSAGE, guardianMayAccess, roleOf } from "../../../lib/admin-roles"

/**
 * Todas las rutas /admin: un Guardian solo pasa por lo que permite admin-roles.ts.
 * Medusa ya autentico al usuario antes de llegar aca; las rutas publicas del panel
 * (por ejemplo, aceptar una invitacion) llegan sin usuario y siguen su curso.
 */
export async function restrictGuardians(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const auth = req.auth_context
  if (!auth?.actor_id || auth.actor_type !== "user") {
    return next()
  }

  const user = await req.scope
    .resolve(Modules.USER)
    .retrieveUser(auth.actor_id, { select: ["id", "metadata"] })
    .catch(() => null)
  // Un usuario que ya no existe no tiene permisos
  if (!user) {
    return res.status(401).json({ type: "unauthorized", message: "Tu sesión ya no es válida." })
  }
  if (roleOf(user.metadata) === "admin") {
    return next()
  }

  const path = (req.originalUrl ?? req.url).split("?")[0]
  if (guardianMayAccess(req.method, path)) {
    return next()
  }
  return res.status(403).json({ type: "not_allowed", message: GUARDIAN_DENIED_MESSAGE })
}
