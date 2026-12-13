import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createShippingOptionsWorkflow, deleteShippingOptionsWorkflow } from "@medusajs/medusa/core-flows"

import { ENVIO_PROVIDER_ID } from "../modules/envio"
import { ENVIO_OPTION_ID } from "../modules/envio/service"

type OldOption = {
  id: string
  name: string
  provider_id: string
  shipping_profile_id: string
  service_zone_id: string
  type: { label: string; description: string | null; code: string } | null
  rules: { attribute: string; operator: string; value: unknown }[] | null
  service_zone: { fulfillment_set: { locations: { id: string }[] } | null } | null
}

/**
 * Pasa las opciones "Envio a domicilio" de los puntos que ya existian (precio
 * fijo, proveedor manual) al envio propio, cuyo precio sale del motor. Los
 * puntos nuevos ya se crean asi. Corre una sola vez con las migraciones.
 */
export default async function seedEnvioShippingOptions({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const link = container.resolve(ContainerRegistrationKeys.LINK)

  const { data } = await query.graph({
    entity: "shipping_option",
    fields: [
      "id",
      "name",
      "provider_id",
      "shipping_profile_id",
      "service_zone_id",
      "type.label",
      "type.description",
      "type.code",
      "rules.attribute",
      "rules.operator",
      "rules.value",
      "service_zone.fulfillment_set.locations.id",
    ],
    filters: { provider_id: "manual_manual" },
  })
  const old = (data as unknown as OldOption[]).filter((o) => o.type?.code === "envio-a-domicilio")
  if (!old.length) {
    logger.info("Envío propio: no hay opciones viejas para pasar.")
    return
  }

  const locationIds = [
    ...new Set(old.flatMap((o) => o.service_zone?.fulfillment_set?.locations?.map((l) => l.id) ?? [])),
  ]
  if (locationIds.length) {
    await link.create(
      locationIds.map((id) => ({
        [Modules.STOCK_LOCATION]: { stock_location_id: id },
        [Modules.FULFILLMENT]: { fulfillment_provider_id: ENVIO_PROVIDER_ID },
      }))
    )
  }

  await createShippingOptionsWorkflow(container).run({
    input: old.map((o) => ({
      name: o.name,
      price_type: "calculated" as const,
      provider_id: ENVIO_PROVIDER_ID,
      data: { id: ENVIO_OPTION_ID },
      service_zone_id: o.service_zone_id,
      shipping_profile_id: o.shipping_profile_id,
      type: {
        label: o.type!.label,
        description: o.type!.description ?? "",
        code: o.type!.code,
      },
      rules: (o.rules ?? []).map((r) => ({
        attribute: r.attribute,
        operator: r.operator as "eq",
        value: r.value as string,
      })),
    })),
  })
  await deleteShippingOptionsWorkflow(container).run({ input: { ids: old.map((o) => o.id) } })
  logger.info(`Envío propio: ${old.length} opciones de envío pasaron al cálculo del motor.`)
}
