import type { DbOrTx } from "../db"
import {
  buildChatSystem,
  type ChatCatalogItem,
  type ChatMessage,
  type ChatProductCard,
  resolveMentions,
  sanitizeHistory,
} from "../domain/gifting/chat"
import { describeGiftTag } from "../domain/gifting/vocabulary"
import { llmComplete } from "../lib/llm"
import { loadPublishedProducts } from "../store/catalog-db"
import { loadBoxSizes } from "../store/gift-box"

type Snapshot = { at: number; system: string; catalog: ChatCatalogItem[] }
let snapshot: Snapshot | null = null
const SNAPSHOT_MS = 5 * 60_000

/** Regalos con stock (precio y etiquetas legibles) y tamaños de caja, como estan ahora. */
async function loadSnapshot(db: DbOrTx): Promise<Snapshot> {
  if (snapshot && Date.now() - snapshot.at < SNAPSHOT_MS) {
    return snapshot
  }
  const [products, boxes] = await Promise.all([loadPublishedProducts(db), loadBoxSizes(db)])
  const catalog: ChatCatalogItem[] = []
  for (const p of products) {
    if ((p.metadata?.gift_kind ?? "product") !== "product") continue
    const v = p.variants?.[0]
    const price = v?.calculated_price?.calculated_amount
    if (!v || typeof price !== "number" || (v.manage_inventory && (v.inventory_quantity ?? 0) <= 0)) continue
    catalog.push({
      handle: p.handle,
      title: p.title,
      price,
      category: p.categories?.[0]?.name ?? null,
      tags: (p.tags ?? []).flatMap((t) => {
        const d = describeGiftTag(t.value)
        return d ? [`${d.group.label}: ${d.option.label}`] : []
      }),
      description: p.description ? p.description.slice(0, 120) : null,
    })
  }
  snapshot = {
    at: Date.now(),
    catalog,
    system: buildChatSystem({
      boxes: boxes.map((b) => ({
        name: b.name,
        max_items: b.max_items,
        max_extras: b.max_extras,
        max_message_length: b.max_message_length,
        box_price: b.box_price,
      })),
      catalog,
    }),
  }
  return snapshot
}

export type ChatReply = { reply: string; products: ChatProductCard[] }

/** Responde un mensaje del cliente con lo que sabe del sitio y del catalogo de ahora. */
export async function chatWithChispa(db: DbOrTx, history: ChatMessage[]): Promise<ChatReply> {
  const messages = sanitizeHistory(history)
  if (!messages.length) {
    return { reply: "¿En qué te puedo ayudar a elegir tu regalo?", products: [] }
  }
  const { system, catalog } = await loadSnapshot(db)
  const result = await llmComplete({ system, messages, maxTokens: 500 })
  if (result.refused || !result.text.trim()) {
    return {
      reply: "Con eso no te puedo ayudar, pero si me contás para quién es el regalo, lo buscamos juntos.",
      products: [],
    }
  }
  const { text, products } = resolveMentions(result.text, catalog)
  return { reply: text, products }
}
