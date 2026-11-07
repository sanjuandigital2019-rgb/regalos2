import { z } from "@medusajs/framework/zod"

const date = z.object({
  kind: z.enum(["birthday", "anniversary", "other"]),
  label: z.string().trim().min(1).max(80),
  month: z.number().int().min(1).max(12),
  day: z.number().int().min(1).max(31),
  year: z.number().int().min(1900).max(2100).nullish(),
  remind_days_before: z.number().int().min(0).max(60).optional(),
})

export const StoreCreateRecipient = z.object({
  name: z.string().trim().min(1).max(80),
  relationship: z.string().trim().max(60).nullish(),
  age_range: z.enum(["0-12", "13-17", "18-29", "30-49", "50+"]).nullish(),
  interests: z.array(z.string().max(40)).max(12).optional(),
  usual_budget: z.number().min(0).nullish(),
  notes: z.string().trim().max(300).nullish(),
  dates: z.array(date).max(6).default([]),
})
export type StoreCreateRecipientType = z.infer<typeof StoreCreateRecipient>
