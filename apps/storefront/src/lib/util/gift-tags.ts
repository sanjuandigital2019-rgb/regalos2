export type GiftTagOption = { value: string; label: string }

export type GiftTagGroup = {
  key: string
  label: string
  options: GiftTagOption[]
}

export type GiftVocabulary = {
  groups: GiftTagGroup[]
  kinds: { value: string; label: string; description: string }[]
}

/** "ocasion:cumpleanos" -> { group: "Ocasión", option: "Cumpleaños" } */
export function describeGiftTag(
  vocabulary: GiftVocabulary,
  value: string
): { group: GiftTagGroup; option: GiftTagOption } | null {
  const [groupKey, optionValue] = value.split(":")
  const group = vocabulary.groups.find((g) => g.key === groupKey)
  const option = group?.options.find((o) => o.value === optionValue)
  return group && option ? { group, option } : null
}
