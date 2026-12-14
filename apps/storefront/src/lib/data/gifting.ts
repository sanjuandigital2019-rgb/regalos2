import { GiftVocabulary } from "@lib/util/gift-tags"
import { GIFT_KINDS, GIFT_TAG_GROUPS } from "@server/domain/gifting/vocabulary"

/** Grupos de etiquetas de regalo (ocasion, para quien, gustos, edad). */
export async function getGiftVocabulary(): Promise<GiftVocabulary> {
  return { groups: GIFT_TAG_GROUPS, kinds: GIFT_KINDS } as GiftVocabulary
}
