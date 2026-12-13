import { z } from "@medusajs/framework/zod"

export const AdminSalesSummary = z.object({ days: z.number().int().positive().optional() }).strict()
