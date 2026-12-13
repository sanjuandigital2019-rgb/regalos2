import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { holidayWorkflows } from "../../../../../workflows/settings"
import { AdminUpdateHolidayType } from "../../validators"

/** POST /admin/delivery-settings/holidays/:id: cambia el nombre de un feriado. */
export async function POST(req: AuthenticatedMedusaRequest<AdminUpdateHolidayType>, res: MedusaResponse) {
  const { result } = await holidayWorkflows.update(req.scope).run({
    input: { id: req.params.id, ...req.validatedBody },
  })
  res.json({ holiday: result })
}

/** DELETE /admin/delivery-settings/holidays/:id */
export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { result } = await holidayWorkflows.remove(req.scope).run({ input: { id: req.params.id } })
  res.json(result)
}
