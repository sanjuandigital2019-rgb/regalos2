import { z } from "@medusajs/framework/zod"

export const StoreBoxQuote = z.object({
  size_code: z.string().min(1),
  lines: z.array(z.object({ variant_id: z.string().min(1), quantity: z.number().int().positive() })),
  message: z.string().nullish(),
})
export type StoreBoxQuoteType = z.infer<typeof StoreBoxQuote>

export const StoreDedication = z.object({
  tone: z.enum(["carinoso", "divertido", "emotivo", "formal"]),
  about: z.string().trim().max(300).nullish(),
  items: z.array(z.string().trim().min(1).max(80)).max(12).nullish(),
  max_length: z.number().int().min(60).max(300),
})
export type StoreDedicationType = z.infer<typeof StoreDedication>
