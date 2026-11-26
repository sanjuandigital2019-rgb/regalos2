"use client"

import { useSortBy } from "react-instantsearch"

import FilterRadioGroup from "@modules/common/components/filter-radio-group"
import { GiftVocabulary } from "@lib/util/gift-tags"
import { CATEGORY_ATTRIBUTE, getSortOptions } from "./attributes"
import CurrentRefinements from "./current-refinements"
import GiftRefinements from "./gift-refinements"
import InStockToggle from "./in-stock-toggle"
import OnSaleToggle from "./on-sale-toggle"
import OptionRefinements from "./option-refinements"
import PriceRange from "./price-range"
import RefinementGroup from "./refinement-group"

const SortProducts = ({ currencyCode }: { currencyCode: string }) => {
  const items = getSortOptions(currencyCode)
  const { currentRefinement, refine } = useSortBy({ items })

  return (
    <FilterRadioGroup
      title="Ordenar por"
      items={items}
      value={currentRefinement}
      handleChange={refine}
      data-testid="sort-by-container"
    />
  )
}

const StoreRefinements = ({
  currencyCode,
  vocabulary,
}: {
  currencyCode: string
  vocabulary: GiftVocabulary
}) => {
  return (
    <div className="flex flex-col gap-12 py-4 mb-8 small:px-0 pl-6 small:w-[250px] small:shrink-0 small:ml-[1.675rem]">
      <SortProducts currencyCode={currencyCode} />
      <CurrentRefinements currencyCode={currencyCode} vocabulary={vocabulary} />
      <InStockToggle />
      <GiftRefinements vocabulary={vocabulary} />
      <RefinementGroup attribute={CATEGORY_ATTRIBUTE} title="Tipo de regalo" />
      <PriceRange currencyCode={currencyCode} />
      <OptionRefinements />
      <OnSaleToggle currencyCode={currencyCode} />
    </div>
  )
}

export default StoreRefinements
