import { z } from "@medusajs/framework/zod"

const STATUSES = ["scheduled", "received", "preparing", "ready_for_pickup", "shipped", "delivered", "problem", "cancelled"] as const

export const AdminChangeDeliveryStatus = z.object({
  status: z.enum(STATUSES),
  note: z.string().nullish(),
  problem_reason: z.string().nullish(),
  carrier_name: z.string().nullish(),
  tracking_url: z.string().url("El link de seguimiento tiene que ser una URL").nullish().or(z.literal("")),
  actual_cost: z.number().min(0).nullish(),
})
export type AdminChangeDeliveryStatusType = z.infer<typeof AdminChangeDeliveryStatus>

export const AdminUpdateDelivery = z.object({
  carrier_name: z.string().nullish(),
  tracking_url: z.string().url("El link de seguimiento tiene que ser una URL").nullish().or(z.literal("")),
  actual_cost: z.number().min(0).nullish(),
  special_instructions: z.string().nullish(),
  /** true: el Guardian que lo pide se asigna la entrega; false: la libera */
  take: z.boolean().optional(),
})
export type AdminUpdateDeliveryType = z.infer<typeof AdminUpdateDelivery>
