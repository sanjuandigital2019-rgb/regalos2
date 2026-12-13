import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { DELIVERY_MODULE } from "../../../../modules/delivery"
import DeliveryModuleService from "../../../../modules/delivery/service"
import { DELIVERY_STATUS_LABELS, DeliveryStatus } from "../../../../modules/delivery/types"
import { AdminUpdateDeliveryType } from "../validators"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { roleOf } from "../../../../lib/admin-roles"

async function load(req: AuthenticatedMedusaRequest) {
  const deliveryService: DeliveryModuleService = req.scope.resolve(DELIVERY_MODULE)
  const delivery = await deliveryService.retrieveDelivery(req.params.id, {
    relations: ["events"],
  })
  return { deliveryService, delivery }
}

const present = (d: Awaited<ReturnType<typeof load>>["delivery"]) => ({
  ...d,
  status_label: DELIVERY_STATUS_LABELS[d.status as DeliveryStatus],
})

/** GET /admin/deliveries/:id */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.json({ delivery: present((await load(req)).delivery) })
}

/** POST /admin/deliveries/:id: datos de la mensajeria, costo real y asignacion. */
export async function POST(req: AuthenticatedMedusaRequest<AdminUpdateDeliveryType>, res: MedusaResponse) {
  const { deliveryService, delivery } = await load(req)
  const body = req.validatedBody
  const actorId = req.auth_context.actor_id
  // Una entrega tomada por otro Guardian solo la suelta el mismo o un administrador
  if (body.take === false && delivery.guardian_user_id && delivery.guardian_user_id !== actorId) {
    const me = await req.scope.resolve(Modules.USER).retrieveUser(actorId, { select: ["id", "metadata"] })
    if (roleOf(me.metadata) !== "admin") {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Esta entrega la tiene otro Guardián: solo quien la tomó o un administrador la puede soltar.")
    }
  }
  await deliveryService.updateDeliveries({
    id: delivery.id,
    ...(body.carrier_name !== undefined ? { carrier_name: body.carrier_name?.trim() || null } : {}),
    ...(body.tracking_url !== undefined ? { tracking_url: body.tracking_url || null } : {}),
    ...(body.actual_cost !== undefined ? { actual_cost: body.actual_cost } : {}),
    ...(body.special_instructions !== undefined ? { special_instructions: body.special_instructions?.trim() || null } : {}),
    ...(body.take !== undefined ? { guardian_user_id: body.take ? actorId : null } : {}),
  })
  res.json({ delivery: present((await load(req)).delivery) })
}
