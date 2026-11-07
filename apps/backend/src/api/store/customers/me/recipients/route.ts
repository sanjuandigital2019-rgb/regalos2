import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createRecipientWorkflow } from "../../../../../workflows/recipients"
import { StoreCreateRecipientType } from "./validators"

/** GET /store/customers/me/recipients: personas importantes del cliente, con sus fechas. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [customer],
  } = await query.graph({
    entity: "customer",
    fields: ["id", "recipients.*", "recipients.important_dates.*"],
    filters: { id: req.auth_context.actor_id },
  })
  res.json({ recipients: (customer?.recipients ?? []).filter(Boolean) })
}

/** POST /store/customers/me/recipients: guarda una persona importante. */
export async function POST(req: AuthenticatedMedusaRequest<StoreCreateRecipientType>, res: MedusaResponse) {
  const { result } = await createRecipientWorkflow(req.scope).run({
    input: { ...req.validatedBody, customer_id: req.auth_context.actor_id },
  })
  res.status(201).json({ recipient: result })
}
