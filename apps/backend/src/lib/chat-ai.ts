import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  buildChatSystem,
  ChatCatalogItem,
  ChatMessage,
  ChatProductCard,
  resolveMentions,
  sanitizeHistory,
} from "../modules/gifting/chat"
import { describeGiftTag } from "../modules/gifting/vocabulary"
import { loadBoxSizes, loadVariants } from "./gift-box"
import { llmComplete } from "./llm"

type Snapshot = { at: number; system: string; catalog: ChatCatalogItem[] }
let snapshot: Snapshot | null = null
const SNAPSHOT_MS = 5 * 60_000

/** Regalos con stock (con precio y etiquetas legibles) y tamaños de caja, tal como están ahora. */
async function loadSnapshot(container: MedusaContainer): Promise<Snapshot> {
  if (snapshot && Date.now() - snapshot.at < SNAPSHOT_MS) {
    return snapshot
  }
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const boxes = await loadBoxSizes(container)
  const currency = "ars"

  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "title", "handle", "description", "metadata", "tags.value", "categories.name", "variants.id"],
    filters: { status: "published" },
    pagination: { take: 100 },
  })
  const giftable = products.filter((p) => p.handle && (p.metadata?.gift_kind ?? "product") === "product")
  const variants = await loadVariants(
    container,
    giftable.map((p) => p.variants?.[0]?.id).filter(Boolean) as string[],
    currency
  )

  const catalog: ChatCatalogItem[] = []
  for (const product of giftable) {
    const variant = product.variants?.[0]?.id ? variants.get(product.variants[0].id) : undefined
    if (!variant || variant.price === null || variant.available <= 0) continue
    catalog.push({
      handle: product.handle!,
      title: product.title,
      price: variant.price,
      category: product.categories?.[0]?.name ?? null,
      tags: (product.tags ?? []).flatMap((t) => {
        const described = t?.value ? describeGiftTag(t.value) : null
        return described ? [`${described.group.label}: ${described.option.label}`] : []
      }),
      description: product.description ? product.description.slice(0, 120) : null,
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

/** Responde un mensaje del cliente con lo que sabe del sitio y del catálogo de ahora. */
export async function chatWithChispa(container: MedusaContainer, history: ChatMessage[]): Promise<ChatReply> {
  const messages = sanitizeHistory(history)
  if (!messages.length) {
    return { reply: "¿En qué te puedo ayudar a elegir tu regalo?", products: [] }
  }
  const { system, catalog } = await loadSnapshot(container)
  const result = await llmComplete({ system, messages, maxTokens: 500 })
  if (result.refused || !result.text.trim()) {
    return { reply: "Con eso no te puedo ayudar, pero si me contás para quién es el regalo, lo buscamos juntos.", products: [] }
  }
  const { text, products } = resolveMentions(result.text, catalog)
  return { reply: text, products }
}
