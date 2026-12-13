import { z } from "@medusajs/framework/zod"

const handle = z.string().trim().min(1).max(120)

export const AdminCreateCombo = z
  .object({
    code: z
      .string()
      .trim()
      .min(1)
      .max(60)
      .regex(/^[a-z0-9-]+$/, "El código va en minúsculas, números y guiones"),
    name: z.string().trim().min(1).max(80),
    audience: z.string().trim().min(1),
    description: z.string().trim().max(200).nullish(),
    badge: z.string().trim().max(30).nullish(),
    box_size_code: z.string().trim().min(1).max(10),
    finish: z.string().trim().min(1).optional(),
    items: z.array(handle).min(1).max(10),
    sort_order: z.number().int().min(0).max(1000).optional(),
    is_active: z.boolean().optional(),
  })
  .strict()
export type AdminCreateComboType = z.infer<typeof AdminCreateCombo>

export const AdminUpdateCombo = AdminCreateCombo.partial().strict()
export type AdminUpdateComboType = z.infer<typeof AdminUpdateCombo>
