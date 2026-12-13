import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import type { MedusaContainer } from "@medusajs/framework/types"

import { GIFTING_MODULE } from "../../modules/gifting"
import { readXp, XP_AUDIENCES, XP_FINISHES } from "../../modules/gifting/experience"
import { recordWorkflows } from "../settings/records"

type Combo = {
  id?: string
  code?: string
  audience?: string
  finish?: string
  box_size_code?: string
  items?: unknown
}

type GiftingLike = {
  listGiftBundles: (filters: Record<string, unknown>, config?: Record<string, unknown>) => Promise<{ id: string }[]>
  listGiftBoxSizes: (filters: Record<string, unknown>, config?: Record<string, unknown>) => Promise<{ id: string }[]>
}

/** Productos (por handle) que se pueden poner en un combo: con datos de la Experiencia. */
async function checkItems(container: MedusaContainer, handles: string[]) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product",
    fields: ["handle", "title", "metadata"],
    filters: { handle: handles },
  })
  const missing = handles.filter((h) => !data.some((p) => p.handle === h))
  if (missing.length) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, `No existen los productos: ${missing.join(", ")}.`)
  }
  const without = data.filter((p) => !readXp(p.metadata as Record<string, unknown> | null))
  if (without.length) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Faltan los datos de la Experiencia (forma y público) en: ${without.map((p) => p.title).join(", ")}.`
    )
  }
}

async function checkCombo(next: Combo, svc: GiftingLike, container: MedusaContainer) {
  if (next.audience !== undefined && !XP_AUDIENCES.some((a) => a.value === next.audience)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "El público no es válido.")
  }
  if (next.finish !== undefined && !XP_FINISHES.includes(next.finish as (typeof XP_FINISHES)[number])) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "La terminación tiene que ser ciruela o marfil.")
  }
  if (next.box_size_code !== undefined) {
    const sizes = await svc.listGiftBoxSizes({ code: next.box_size_code }, { select: ["id"] })
    if (!sizes.length) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, `No existe el tamaño de caja "${next.box_size_code}".`)
    }
  }
  if (next.items !== undefined) {
    if (!Array.isArray(next.items) || !next.items.length || next.items.some((h) => typeof h !== "string")) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "El combo necesita al menos un producto.")
    }
    await checkItems(container, next.items as string[])
  }
  if (next.code !== undefined) {
    const same = await svc.listGiftBundles({ code: next.code }, { select: ["id"] })
    if (same.some((c) => c.id !== next.id)) {
      throw new MedusaError(MedusaError.Types.DUPLICATE_ERROR, `Ya hay un combo con el código "${next.code}".`)
    }
  }
}

/** Altas, cambios y bajas de combos de la Experiencia, con sus reglas. */
export const comboWorkflows = recordWorkflows(
  "gift-combo",
  { module: GIFTING_MODULE, singular: "GiftBundle", plural: "GiftBundles" },
  {
    create: (input, svc, container) => checkCombo(input as Combo, svc as unknown as GiftingLike, container),
    update: (next, svc, container) => checkCombo(next as Combo, svc as unknown as GiftingLike, container),
    fields: ["code", "audience", "finish", "box_size_code", "items"],
  }
)
