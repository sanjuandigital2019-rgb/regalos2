import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createPartnerPointWorkflow } from "../../../workflows/partner-points/create-partner-point"
import { PARTNER_POINT_FIELDS } from "./fields"
import { AdminCreatePartnerPointType } from "./validators"

/** GET /admin/partner-points: puntos aliados con horarios y ubicacion. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: partner_points } = await query.graph({
    entity: "partner_point",
    fields: PARTNER_POINT_FIELDS,
  })
  partner_points.sort((a, b) => a.name.localeCompare(b.name, "es"))

  res.json({ partner_points })
}

/** POST /admin/partner-points: alta de un punto listo para operar. */
export async function POST(
  req: AuthenticatedMedusaRequest<AdminCreatePartnerPointType>,
  res: MedusaResponse
) {
  const { result } = await createPartnerPointWorkflow(req.scope).run({
    input: req.validatedBody,
  })

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [partner_point],
  } = await query.graph({
    entity: "partner_point",
    fields: PARTNER_POINT_FIELDS,
    filters: { id: result.id },
  })

  res.status(201).json({ partner_point })
}
