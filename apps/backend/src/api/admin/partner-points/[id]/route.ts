import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { updatePartnerPointWorkflow } from "../../../../workflows/partner-points/update-partner-point"
import { PARTNER_POINT_FIELDS } from "../fields"
import { AdminUpdatePartnerPointType } from "../validators"

async function retrievePoint(req: AuthenticatedMedusaRequest, id: string) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [partner_point],
  } = await query.graph(
    {
      entity: "partner_point",
      fields: PARTNER_POINT_FIELDS,
      filters: { id },
    },
    { throwIfKeyNotFound: true }
  )
  return partner_point
}

/** GET /admin/partner-points/:id */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.json({ partner_point: await retrievePoint(req, req.params.id) })
}

/**
 * POST /admin/partner-points/:id: edita datos, horarios o direccion.
 * Para dar de baja un punto se lo desactiva (is_active: false) y conserva
 * su historial de stock y entregas.
 */
export async function POST(
  req: AuthenticatedMedusaRequest<AdminUpdatePartnerPointType>,
  res: MedusaResponse
) {
  await updatePartnerPointWorkflow(req.scope).run({
    input: { id: req.params.id, ...req.validatedBody },
  })

  res.json({ partner_point: await retrievePoint(req, req.params.id) })
}
