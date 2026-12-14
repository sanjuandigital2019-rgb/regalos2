import { HttpTypes } from "@lib/store-types"

type Line = HttpTypes.StoreCartLineItem

export type CartEntry =
  | { kind: "item"; item: Line }
  | { kind: "box"; id: string; title: string; contents: number; items: Line[] }

const role = (item: Line) => item.metadata?.gift_box_role as string | undefined
const boxId = (item: Line) => item.metadata?.gift_box_id as string | undefined

/**
 * Ordena el carrito del mas nuevo al mas viejo y junta las lineas de cada
 * caja de regalo (la caja primero, despues su contenido) bajo un mismo grupo.
 */
export function groupCartItems(items: Line[]): CartEntry[] {
  const sorted = [...items].sort((a, b) => ((a.created_at ?? "") > (b.created_at ?? "") ? -1 : 1))
  const entries: CartEntry[] = []
  const seen = new Set<string>()

  for (const item of sorted) {
    const id = boxId(item)
    if (!id) {
      entries.push({ kind: "item", item })
      continue
    }
    if (seen.has(id)) {
      continue
    }
    seen.add(id)
    const members = sorted.filter((i) => boxId(i) === id)
    const box = members.find((i) => role(i) === "box")
    const rest = members.filter((i) => role(i) !== "box")
    entries.push({
      kind: "box",
      id,
      title: box?.product_title ?? "Caja de regalo",
      contents: rest.filter((i) => role(i) === "product").reduce((acc, i) => acc + i.quantity, 0),
      items: [...(box ? [box] : []), ...rest],
    })
  }
  return entries
}
