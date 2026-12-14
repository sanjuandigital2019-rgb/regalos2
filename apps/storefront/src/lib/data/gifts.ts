import "server-only"

import { db } from "@server/db"
import type { GiftView } from "@server/domain/gifting/gift-view"
import { giftForCode } from "@server/store/orders"

export type Gift = GiftView

/** Lo que ve quien recibe el regalo al escanear el QR. Un codigo invalido da null. */
export async function getGift(code: string): Promise<Gift | null> {
  if (typeof code !== "string" || code.length > 200) return null
  return giftForCode(db(), code)
}
