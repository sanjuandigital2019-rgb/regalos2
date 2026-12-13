import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { deleteRecipientWorkflow, updateRecipientWorkflow } from "../../../../../../workflows/recipients"
import { StoreUpdateRecipientType } from "../validators"

/** POST /store/customers/me/recipients/:id: cambia una persona del cliente y sus fechas. */
export async function POST(req: AuthenticatedMedusaRequest<StoreUpdateRecipientType>, res: MedusaResponse) {
  await updateRecipientWorkflow(req.scope).run({
    input: { ...req.validatedBody, customer_id: req.auth_context.actor_id, recipient_id: req.params.id },
  })
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [recipient],
  } = await query.graph({
    entity: "recipient",
    fields: ["*", "important_dates.*"],
    filters: { id: req.params.id },
  })
  res.json({ recipient })
}

/** DELETE /store/customers/me/recipients/:id: borra una persona del cliente. */
export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  await deleteRecipientWorkflow(req.scope).run({
    input: { customer_id: req.auth_context.actor_id, recipient_id: req.params.id },
  })
  res.json({ id: req.params.id, deleted: true })
}
