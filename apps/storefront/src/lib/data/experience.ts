"use server"

import { sdk } from "@lib/config"
import type { ExperienceCatalog } from "@modules/experience/catalog"

const EMPTY: ExperienceCatalog = { currency_code: "ars", gifts: [], combos: [], box_sizes: [], card: null }

/**
 * Catálogo de la Experiencia con precios y stock reales. Se cachea un par de
 * minutos: el stock se vuelve a validar al agregar la caja al carrito.
 */
export async function getExperienceCatalog(): Promise<ExperienceCatalog> {
  try {
    return await sdk.client.fetch<ExperienceCatalog>("/store/gifting/experience", {
      next: { revalidate: 120, tags: ["experience"] },
      cache: "force-cache",
    })
  } catch {
    return EMPTY
  }
}
