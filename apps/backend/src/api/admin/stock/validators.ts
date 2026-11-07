import { z } from "@medusajs/framework/zod"

const qty = z.number().int()

export const AdminAdjustStock = z.object({
  location_id: z.string().min(1),
  kind: z.enum(["entry", "adjustment"]),
  items: z
    .array(
      z.object({
        inventory_item_id: z.string().min(1),
        mode: z.enum(["set", "add"]),
        quantity: qty,
      })
    )
    .min(1),
  note: z.string().nullish(),
})
export type AdminAdjustStockType = z.infer<typeof AdminAdjustStock>

export const AdminTransferStock = z.object({
  from_location_id: z.string().min(1),
  to_location_id: z.string().min(1),
  items: z
    .array(z.object({ inventory_item_id: z.string().min(1), quantity: qty.positive() }))
    .min(1),
  note: z.string().nullish(),
})
export type AdminTransferStockType = z.infer<typeof AdminTransferStock>

export const AdminImportStock = z.object({
  csv: z.string().min(1).max(2_000_000),
})
export type AdminImportStockType = z.infer<typeof AdminImportStock>

export const AdminSetThreshold = z
  .object({
    inventory_item_id: z.string().min(1),
    location_id: z.string().min(1).nullable(),
    min_quantity: qty.min(0),
    target_quantity: qty.min(0),
  })
  .refine((t) => t.target_quantity >= t.min_quantity, {
    message: "El objetivo no puede ser menor que el mínimo",
  })
export type AdminSetThresholdType = z.infer<typeof AdminSetThreshold>
