"use client"

import clsx from "clsx"
import { useRefinementList } from "react-instantsearch"

import { describeGiftTag, GiftVocabulary } from "@lib/util/gift-tags"
import { LABELS_ATTRIBUTE } from "./attributes"

/**
 * Filtros de regalo: las etiquetas "grupo:opcion" de los productos agrupadas
 * en Ocasión, Para quién, Gustos y Edad, con sus nombres en español.
 * Varias opciones se combinan: muestran productos que cumplen todas.
 */
const GiftRefinements = ({ vocabulary }: { vocabulary: GiftVocabulary }) => {
  const { items, refine } = useRefinementList({
    attribute: LABELS_ATTRIBUTE,
    limit: 200,
    operator: "and",
  })

  const byValue = new Map(items.map((item) => [item.value, item]))

  return (
    <>
      {vocabulary.groups.map((group) => {
        const options = group.options
          .map((option) => ({ option, item: byValue.get(`${group.key}:${option.value}`) }))
          .filter((entry) => entry.item)
        if (!options.length) {
          return null
        }
        return (
          <div key={group.key} className="flex flex-col gap-y-3" data-testid={`gift-filter-${group.key}`}>
            <span className="txt-compact-small-plus text-ui-fg-subtle">{group.label}</span>
            <ul className="flex flex-col gap-y-2 pr-6">
              {options.map(({ option, item }) => (
                <li key={option.value}>
                  <label className="flex cursor-pointer items-start gap-x-2">
                    <input
                      type="checkbox"
                      checked={item!.isRefined}
                      onChange={() => refine(item!.value)}
                      className="mt-1 shrink-0 accent-ui-fg-interactive"
                    />
                    <span
                      className={clsx("text-small-regular min-w-0 break-words", {
                        "text-ui-fg-base": item!.isRefined,
                        "text-ui-fg-subtle": !item!.isRefined,
                      })}
                    >
                      {option.label}
                    </span>
                    <span className="text-small-regular shrink-0 text-ui-fg-muted">({item!.count})</span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </>
  )
}

export const giftTagChipLabel = (vocabulary: GiftVocabulary, value: string, fallback: string) => {
  const described = describeGiftTag(vocabulary, value)
  return described ? `${described.group.label}: ${described.option.label}` : fallback
}

export default GiftRefinements
