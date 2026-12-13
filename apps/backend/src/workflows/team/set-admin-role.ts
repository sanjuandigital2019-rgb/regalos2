import { MedusaError, Modules } from "@medusajs/framework/utils"
import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"

import { AdminRole, roleOf, ROLE_LABELS } from "../../lib/admin-roles"

type Input = { user_id: string; role: AdminRole }

/** Cambia el rol en user.metadata sin tocar el resto de los datos; siempre queda un administrador. */
const setAdminRoleStep = createStep(
  "set-admin-role",
  async (input: Input, { container }) => {
    const users = container.resolve(Modules.USER)
    const user = await users.retrieveUser(input.user_id, { select: ["id", "email", "metadata"] })
    const previous = user.metadata ?? null

    if (input.role !== "admin" && roleOf(previous) === "admin") {
      const all = await users.listUsers({}, { select: ["id", "metadata"] })
      const admins = all.filter((u) => u.id !== user.id && roleOf(u.metadata) === "admin")
      if (!admins.length) {
        throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Tiene que quedar al menos un administrador.")
      }
    }

    const updated = await users.updateUsers({
      id: user.id,
      metadata: { ...(previous ?? {}), role: input.role },
    })
    const role = roleOf(updated.metadata)
    return new StepResponse(
      { id: updated.id, email: updated.email, role, role_label: ROLE_LABELS[role] },
      { id: user.id, metadata: previous }
    )
  },
  async (before, { container }) => {
    if (before) {
      await container.resolve(Modules.USER).updateUsers({ id: before.id, metadata: before.metadata ?? {} })
    }
  }
)

export const setAdminRoleWorkflow = createWorkflow("set-admin-role", (input: Input) => {
  return new WorkflowResponse(setAdminRoleStep(input))
})
