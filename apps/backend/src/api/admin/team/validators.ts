import { z } from "@medusajs/framework/zod"

import { ADMIN_ROLES } from "../../../lib/admin-roles"

export const AdminSetRole = z.object({
  role: z.enum(ADMIN_ROLES),
})
export type AdminSetRoleType = z.infer<typeof AdminSetRole>
