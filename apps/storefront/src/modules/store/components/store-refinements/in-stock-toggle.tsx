"use client"

import { useToggleRefinement } from "react-instantsearch"

import { IN_STOCK_ATTRIBUTE } from "./attributes"

/** Deja solo los productos que se pueden comprar ahora (con stock en algún punto). */
const InStockToggle = () => {
  const { value, refine, canRefine } = useToggleRefinement({
    attribute: IN_STOCK_ATTRIBUTE,
    on: true,
  })

  if (!canRefine) {
    return null
  }

  return (
    <div className="flex flex-col gap-y-3" data-testid="in-stock-filter">
      <span className="txt-compact-small-plus text-ui-fg-subtle">Disponibilidad</span>
      <label className="flex cursor-pointer items-center gap-x-2">
        <input
          type="checkbox"
          checked={value.isRefined}
          onChange={() => refine(value)}
          className="shrink-0 accent-ui-fg-interactive"
          data-testid="in-stock-toggle"
        />
        <span className="text-small-regular text-ui-fg-subtle">Solo con stock ahora</span>
        {typeof value.count === "number" && (
          <span className="text-small-regular text-ui-fg-muted">({value.count})</span>
        )}
      </label>
    </div>
  )
}

export default InStockToggle
