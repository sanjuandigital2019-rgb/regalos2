import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { GIFTING_MODULE } from "../../../modules/gifting"
import GiftingModuleService from "../../../modules/gifting/service"
import { comboWorkflows } from "../../../workflows/combos"
import { AdminCreateComboType } from "./validators"

/** GET /admin/combos: todos los combos de la Experiencia, activos o no. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const gifting: GiftingModuleService = req.scope.resolve(GIFTING_MODULE)
  const combos = await gifting.listGiftBundles({}, { order: { sort_order: "ASC", name: "ASC" } })
  res.json({ combos })
}

/** POST /admin/combos: crea un combo. */
export async function POST(req: AuthenticatedMedusaRequest<AdminCreateComboType>, res: MedusaResponse) {
  const { result } = await comboWorkflows.create(req.scope).run({ input: req.validatedBody })
  res.status(201).json({ combo: result })
}
