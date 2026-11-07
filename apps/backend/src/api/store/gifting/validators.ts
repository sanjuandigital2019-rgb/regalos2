import { z } from "@medusajs/framework/zod"

export const StoreBoxQuote = z.object({
  size_code: z.string().min(1),
  lines: z.array(z.object({ variant_id: z.string().min(1), quantity: z.number().int().positive() })),
  message: z.string().nullish(),
})
export type StoreBoxQuoteType = z.infer<typeof StoreBoxQuote>
