import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { createBoxSizeWorkflow } from "../../../workflows/box-sizes"
import { AdminCreateBoxSizeType } from "./validators"

export const BOX_SIZE_FIELDS = [
  "id",
  "code",
  "name",
  "description",
  "max_items",
  "max_extras",
  "max_message_length",
  "sort_order",
  "is_active",
  "product_variant.id",
  "product_variant.title",
  "product_variant.sku",
  "product_variant.product.title",
]

/** GET /admin/box-sizes: tamaños de caja con la caja que se vende para cada uno. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "gift_box_size", fields: BOX_SIZE_FIELDS })
  data.sort((a, b) => a.sort_order - b.sort_order)
  res.json({ box_sizes: data })
}

/** POST /admin/box-sizes: nuevo tamaño, unido a la variante de la caja. */
export async function POST(req: AuthenticatedMedusaRequest<AdminCreateBoxSizeType>, res: MedusaResponse) {
  const { result } = await createBoxSizeWorkflow(req.scope).run({ input: req.validatedBody })
  res.status(201).json({ box_size: result })
}
