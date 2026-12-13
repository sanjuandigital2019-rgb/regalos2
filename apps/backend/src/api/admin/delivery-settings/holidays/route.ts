import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { holidayWorkflows } from "../../../../workflows/settings"
import { AdminCreateHolidayType } from "../validators"

/** POST /admin/delivery-settings/holidays: carga un feriado. */
export async function POST(req: AuthenticatedMedusaRequest<AdminCreateHolidayType>, res: MedusaResponse) {
  const { result } = await holidayWorkflows.create(req.scope).run({ input: req.validatedBody })
  res.status(201).json({ holiday: result })
}
