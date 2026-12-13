import { z } from "@medusajs/framework/zod"

const fields = {
  code: z
    .string()
    .trim()
    .min(1)
    .max(20)
    .regex(/^[A-Za-z0-9_-]+$/, "El código solo lleva letras, números, - y _"),
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(300).nullish(),
  max_items: z.number().int().min(1).max(50),
  max_extras: z.number().int().min(0).max(20).optional(),
  max_message_length: z.number().int().min(20).max(1000).optional(),
  sort_order: z.number().int().min(0).max(1000).optional(),
  is_active: z.boolean().optional(),
  variant_id: z.string().min(1),
}

export const AdminCreateBoxSize = z.object(fields).strict()
export type AdminCreateBoxSizeType = z.infer<typeof AdminCreateBoxSize>
export const AdminUpdateBoxSize = z.object(fields).partial().strict()
export type AdminUpdateBoxSizeType = z.infer<typeof AdminUpdateBoxSize>
