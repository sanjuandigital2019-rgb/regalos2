import { z } from "@medusajs/framework/zod"

import { GIFT_TAG_GROUPS } from "../../../../../modules/gifting/vocabulary"

/** Los mismos rangos que el filtro de edad del catalogo. */
const AGE_RANGES = GIFT_TAG_GROUPS.find((group) => group.key === "edad")!.options.map(
  (option) => option.value
) as [string, ...string[]]

/** Dias de aviso antes de una fecha importante. */
export const REMIND_DAYS = [3, 7, 14] as const

const date = z.object({
  kind: z.enum(["birthday", "anniversary", "other"]),
  label: z.string().trim().min(1).max(80),
  month: z.number().int().min(1).max(12),
  day: z.number().int().min(1).max(31),
  year: z.number().int().min(1900).max(2100).nullish(),
  remind_days_before: z
    .number()
    .int()
    .refine((days) => (REMIND_DAYS as readonly number[]).includes(days), "Elegí 3, 7 o 14 días.")
    .optional(),
})

export const StoreCreateRecipient = z.object({
  name: z.string().trim().min(1).max(80),
  relationship: z.string().trim().max(60).nullish(),
  age_range: z.enum(AGE_RANGES).nullish(),
  interests: z.array(z.string().max(40)).max(12).optional(),
  usual_budget: z.number().min(0).nullish(),
  notes: z.string().trim().max(300).nullish(),
  dates: z.array(date).max(6).default([]),
})
export type StoreCreateRecipientType = z.infer<typeof StoreCreateRecipient>
