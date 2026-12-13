import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

type Reservation = {
  id: string
  line_item_id: string | null
  inventory_item_id: string
  location_id: string
  quantity: number
  description: string | null
  external_id: string | null
  allow_backorder: boolean
  metadata: Record<string, unknown> | null
}

/** Lo que hace falta para deshacer: la reserva nueva y la original. */
type Moved = { created_id: string; original: Reservation }

const recreate = (r: Reservation, locationId: string) => ({
  line_item_id: r.line_item_id ?? undefined,
  inventory_item_id: r.inventory_item_id,
  location_id: locationId,
  quantity: Number(r.quantity),
  description: r.description ?? undefined,
  external_id: r.external_id ?? undefined,
  allow_backorder: r.allow_backorder,
  metadata: r.metadata ?? undefined,
})

/**
 * Medusa reserva el stock en el primer punto que lo tenga. Este paso lo pasa
 * al punto que eligio el motor (el de la entrega), si ahi alcanza. Lo que no
 * alcance queda donde estaba y el Guardian lo ve en el panel de stock.
 */
export const moveReservationsToPointStep = createStep(
  "move-reservations-to-point",
  async (input: { order_id: string; location_id: string }, { container }) => {
    const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const inventory = container.resolve(Modules.INVENTORY)

    const {
      data: [order],
    } = await query.graph({
      entity: "order",
      fields: ["id", "items.id"],
      filters: { id: input.order_id },
    })
    const lineIds = (order?.items ?? []).map((i) => i?.id).filter(Boolean) as string[]
    if (!lineIds.length || input.location_id === "sin_punto") {
      return new StepResponse([] as Moved[], [] as Moved[])
    }

    const reservations = await inventory.listReservationItems({ line_item_id: lineIds })
    const elsewhere = reservations.filter((r) => r.location_id !== input.location_id)
    if (!elsewhere.length) {
      return new StepResponse([] as Moved[], [] as Moved[])
    }

    const itemIds = [...new Set(elsewhere.map((r) => r.inventory_item_id))]
    const levels = await inventory.listInventoryLevels({ inventory_item_id: itemIds, location_id: input.location_id })
    const free = new Map(
      levels.map((l) => [l.inventory_item_id, Number(l.stocked_quantity) - Number(l.reserved_quantity)])
    )

    const toMove: Reservation[] = []
    for (const r of elsewhere as unknown as Reservation[]) {
      const quantity = Number(r.quantity)
      const available = free.get(r.inventory_item_id) ?? 0
      if (available < quantity) {
        logger.warn(
          `Pedido ${input.order_id}: la reserva ${r.id} queda en ${r.location_id}, en el punto elegido no alcanza.`
        )
        continue
      }
      free.set(r.inventory_item_id, available - quantity)
      toMove.push(r)
    }

    // Se borra y se vuelve a crear: Medusa 2.21 no descuenta lo reservado en el
    // punto viejo cuando se cambia la ubicacion de una reserva existente
    const moved: Moved[] = []
    if (toMove.length) {
      await inventory.deleteReservationItems(toMove.map((r) => r.id))
      const created = await inventory.createReservationItems(toMove.map((r) => recreate(r, input.location_id)))
      toMove.forEach((r, i) => moved.push({ created_id: created[i].id, original: r }))
    }
    return new StepResponse(moved, moved)
  },
  async (moved, { container }) => {
    if (!moved?.length) return
    const inventory = container.resolve(Modules.INVENTORY)
    await inventory.deleteReservationItems(moved.map((m) => m.created_id))
    await inventory.createReservationItems(moved.map((m) => recreate(m.original, m.original.location_id)))
  }
)
