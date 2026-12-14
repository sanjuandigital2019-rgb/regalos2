import "server-only"

import { unstable_cache } from "next/cache"

import type { ExperienceCatalog } from "@modules/experience/catalog"
import { db } from "@server/db"
import { CATALOG_TAG } from "@server/store/catalog"
import { loadExperienceCatalog } from "@server/store/experience"

const EMPTY: ExperienceCatalog = { currency_code: "ars", gifts: [], combos: [], box_sizes: [], card: null }

const cached = unstable_cache(async () => loadExperienceCatalog(db()), ["experiencia"], {
  revalidate: 120,
  tags: [CATALOG_TAG],
})

/**
 * Catálogo de la Experiencia con precios y stock reales. Se cachea un par de
 * minutos: el stock se vuelve a validar al agregar la caja al carrito.
 */
export async function getExperienceCatalog(): Promise<ExperienceCatalog> {
  try {
    return (await cached()) as unknown as ExperienceCatalog
  } catch {
    return EMPTY
  }
}
