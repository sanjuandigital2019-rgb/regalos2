import { XP_FINISHES } from "../../../modules/gifting/experience"
import { z } from "@medusajs/framework/zod"

export const StoreBoxQuote = z.object({
  size_code: z.string().min(1),
  lines: z.array(z.object({ variant_id: z.string().min(1), quantity: z.number().int().positive() })),
  message: z.string().nullish(),
  finish: z.enum(XP_FINISHES).nullish(),
})
export type StoreBoxQuoteType = z.infer<typeof StoreBoxQuote>

export const StoreDedication = z.object({
  tone: z.enum(["carinoso", "divertido", "emotivo", "formal"]),
  about: z.string().trim().max(300).nullish(),
  items: z.array(z.string().trim().min(1).max(80)).max(12).nullish(),
  /** Si viene, la IA mejora este texto en lugar de escribir uno nuevo. */
  draft: z.string().trim().max(300).nullish(),
  max_length: z.number().int().min(60).max(300),
})
export type StoreDedicationType = z.infer<typeof StoreDedication>

const short = (max: number) => z.string().trim().max(max).nullish()

export const StoreAdvice = z.object({
  answers: z.object({
    para: short(60),
    ocasion: short(60),
    intencion: short(60),
    genero: short(60),
    gustos: z.array(z.string().trim().max(60)).max(10).optional(),
    presupuesto: z.number().positive().max(10_000_000).nullish(),
    notas: short(300),
  }),
  candidates: z
    .array(
      z.object({
        handle: z.string().trim().min(1).max(120),
        title: z.string().trim().min(1).max(120),
        description: short(240),
        price: z.number().nonnegative(),
      })
    )
    .min(1)
    .max(12),
})
export type StoreAdviceType = z.infer<typeof StoreAdvice>

export const StoreChat = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(1500),
      })
    )
    .min(1)
    .max(30),
})
export type StoreChatType = z.infer<typeof StoreChat>
