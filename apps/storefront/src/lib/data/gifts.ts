import { sdk } from "@lib/config"

export type Gift = {
  message: string | null
  box: { title: string } | null
  items: { title: string; quantity: number; thumbnail: string | null; handle: string | null }[]
}

/** Lo que ve quien recibe el regalo al escanear el QR. Un codigo invalido da null. */
export async function getGift(code: string): Promise<Gift | null> {
  try {
    const { gift } = await sdk.client.fetch<{ gift: Gift }>(
      `/store/gifts/${encodeURIComponent(code)}`,
      { cache: "no-store" }
    )
    return gift
  } catch {
    return null
  }
}
