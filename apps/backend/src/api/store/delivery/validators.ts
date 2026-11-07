import { z } from "@medusajs/framework/zod"

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora con formato HH:MM")

export const StoreQuoteDelivery = z.object({
  items: z
    .array(
      z.object({
        variant_id: z.string().min(1),
        quantity: z.number().int().positive(),
      })
    )
    .min(1),
  destination: z.object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  }),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha con formato YYYY-MM-DD"),
  window: z.object({ starts_at: hhmm, ends_at: hhmm }),
  allow_split: z.boolean().optional(),
})

export type StoreQuoteDeliveryType = z.infer<typeof StoreQuoteDelivery>
