import { z } from "@medusajs/framework/zod"

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$|^24:00$/, "Hora con formato HH:MM")

const openingHour = z
  .object({
    weekday: z.number().int().min(0).max(6),
    opens_at: hhmm,
    closes_at: hhmm,
  })
  .refine((h) => h.opens_at < h.closes_at, {
    message: "La hora de cierre tiene que ser posterior a la de apertura",
  })

const address = z.object({
  address_1: z.string().min(1),
  city: z.string().min(1),
  province: z.string().nullish(),
  postal_code: z.string().nullish(),
  country_code: z.string().length(2).optional(),
})

const pointFields = {
  name: z.string().min(1),
  address,
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  prep_capacity_per_window: z.number().int().min(0).optional(),
  prep_time_minutes: z.number().int().min(0).optional(),
  contact_name: z.string().nullish(),
  contact_phone: z.string().nullish(),
  notes: z.string().nullish(),
  is_active: z.boolean().optional(),
  opening_hours: z.array(openingHour),
}

export const AdminCreatePartnerPoint = z.object(pointFields)
export type AdminCreatePartnerPointType = z.infer<typeof AdminCreatePartnerPoint>

export const AdminUpdatePartnerPoint = z.object(pointFields).partial()
export type AdminUpdatePartnerPointType = z.infer<typeof AdminUpdatePartnerPoint>
