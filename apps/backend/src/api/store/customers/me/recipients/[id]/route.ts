import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { deleteRecipientWorkflow } from "../../../../../../workflows/recipients"

/** DELETE /store/customers/me/recipients/:id: borra una persona del cliente. */
export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  await deleteRecipientWorkflow(req.scope).run({
    input: { customer_id: req.auth_context.actor_id, recipient_id: req.params.id },
  })
  res.json({ id: req.params.id, deleted: true })
}
