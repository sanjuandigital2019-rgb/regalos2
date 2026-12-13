import { z } from "@medusajs/framework/zod"

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$|^24:00$/, "Hora con formato HH:MM")
const money = z.number().min(0).max(10_000_000)

const rateFields = {
  name: z.string().trim().min(1).max(80),
  currency_code: z.string().length(3).toLowerCase().optional(),
  base_amount: money,
  per_km_amount: money,
  split_surcharge_amount: money.optional(),
  max_distance_km: z.number().positive().max(200).optional(),
  road_factor: z.number().min(1).max(3).optional(),
  average_speed_kmh: z.number().positive().max(120).optional(),
  demand_threshold: z.number().min(0).max(1).optional(),
  demand_factor: z.number().min(1).max(5).optional(),
  round_to: z.number().int().min(1).max(10_000).optional(),
}
export const AdminCreateRate = z.object(rateFields).strict()
export type AdminCreateRateType = z.infer<typeof AdminCreateRate>
export const AdminUpdateRate = z.object(rateFields).partial().strict()
export type AdminUpdateRateType = z.infer<typeof AdminUpdateRate>

const surchargeFields = {
  label: z.string().trim().min(1).max(80),
  weekday: z.number().int().min(0).max(6).nullish(),
  holidays_only: z.boolean().optional(),
  starts_at: hhmm.nullish(),
  ends_at: hhmm.nullish(),
  factor: z.number().min(1).max(5),
}
export const AdminCreateSurcharge = z.object(surchargeFields).strict()
export type AdminCreateSurchargeType = z.infer<typeof AdminCreateSurcharge>
export const AdminUpdateSurcharge = z.object(surchargeFields).partial().strict()
export type AdminUpdateSurchargeType = z.infer<typeof AdminUpdateSurcharge>

const windowFields = {
  label: z.string().trim().min(1).max(80),
  starts_at: hhmm,
  ends_at: hhmm,
  sort_order: z.number().int().min(0).max(1000).optional(),
  is_active: z.boolean().optional(),
}
export const AdminCreateWindow = z.object(windowFields).strict()
export type AdminCreateWindowType = z.infer<typeof AdminCreateWindow>
export const AdminUpdateWindow = z.object(windowFields).partial().strict()
export type AdminUpdateWindowType = z.infer<typeof AdminUpdateWindow>

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha con formato AAAA-MM-DD")
  .refine((v) => {
    const d = new Date(`${v}T00:00:00Z`)
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v
  }, "La fecha no existe")

export const AdminCreateHoliday = z.object({ date: isoDate, label: z.string().trim().min(1).max(80) }).strict()
export type AdminCreateHolidayType = z.infer<typeof AdminCreateHoliday>
export const AdminUpdateHoliday = z.object({ label: z.string().trim().min(1).max(80) }).strict()
export type AdminUpdateHolidayType = z.infer<typeof AdminUpdateHoliday>
