import { z } from "@medusajs/framework/zod"

import { GIFT_TAG_GROUPS } from "../../../../../modules/gifting/vocabulary"

/** Los mismos rangos que el filtro de edad del catalogo. */
const AGE_RANGES = GIFT_TAG_GROUPS.find((group) => group.key === "edad")!.options.map(
  (option) => option.value
) as [string, ...string[]]

/** Dias de aviso antes de una fecha importante. */
export const REMIND_DAYS = [3, 7, 14] as const

/** Dias de cada mes; febrero admite el 29 (los recordatorios lo pasan al 28 en anios comunes). */
const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

const dateFields = z.object({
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
const validDay = (d: { month: number; day: number }) => d.day <= DAYS_IN_MONTH[d.month - 1]
const DAY_MESSAGE = { message: "Ese día no existe en ese mes.", path: ["day"] }

const date = dateFields.refine(validDay, DAY_MESSAGE)
/** Al editar, una fecha con id cambia esa fecha; sin id, se agrega. */
const editableDate = dateFields.extend({ id: z.string().optional() }).refine(validDay, DAY_MESSAGE)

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

/** Cambios de una persona. Si vienen las fechas, reemplazan a las que tenia. */
export const StoreUpdateRecipient = z
  .object({
    name: z.string().trim().min(1).max(80),
    relationship: z.string().trim().max(60).nullish(),
    age_range: z.enum(AGE_RANGES).nullish(),
    interests: z.array(z.string().max(40)).max(12),
    usual_budget: z.number().min(0).nullish(),
    notes: z.string().trim().max(300).nullish(),
    dates: z.array(editableDate).max(6),
  })
  .partial()
  .strict()
export type StoreUpdateRecipientType = z.infer<typeof StoreUpdateRecipient>
