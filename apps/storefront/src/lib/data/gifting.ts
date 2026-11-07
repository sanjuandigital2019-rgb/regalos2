"use server"

import { sdk } from "@lib/config"
import { GiftVocabulary } from "@lib/util/gift-tags"

const EMPTY: GiftVocabulary = { groups: [], kinds: [] }

/** Grupos de etiquetas de regalo (ocasion, para quien, gustos, edad) del backend. */
export async function getGiftVocabulary(): Promise<GiftVocabulary> {
  try {
    return await sdk.client.fetch<GiftVocabulary>("/store/gifting/vocabulary", {
      next: { revalidate: 3600, tags: ["gift-vocabulary"] },
      cache: "force-cache",
    })
  } catch {
    return EMPTY
  }
}
