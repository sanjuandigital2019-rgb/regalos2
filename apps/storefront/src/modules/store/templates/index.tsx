"use client"

import type { SearchClient } from "instantsearch.js"
import { Configure, InstantSearch } from "react-instantsearch"

import { PRODUCT_INDEX_NAME, searchClient } from "@lib/search-client"
import { GiftVocabulary } from "@lib/util/gift-tags"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import StoreHits from "@modules/store/components/store-hits"
import StoreRefinements from "@modules/store/components/store-refinements"
import StoreSearchBox from "@modules/store/components/store-search-box"

const PRODUCT_LIMIT = 12

const StoreTemplate = ({
  currencyCode,
  vocabulary,
}: {
  currencyCode: string
  vocabulary: GiftVocabulary
}) => {
  return (
    <div data-testid="category-container">
      <header className="brand-plum-dots relative overflow-hidden">
        <div className="content-container flex flex-col items-start gap-5 py-10 small:flex-row small:items-end small:justify-between small:py-14">
          <div className="flex flex-col gap-3">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--brand-accent)]">Elegí, mirá y regalá</span>
            <h1 className="font-serif-xp text-5xl font-semibold text-[var(--brand-ivory)] small:text-7xl" data-testid="store-page-title">
              Catálogo
            </h1>
            <p className="max-w-md text-[rgba(245,230,210,0.82)]">Cada regalo puede ir en tu caja, con tu carta adentro.</p>
          </div>
          <LocalizedClientLink href="/experiencia" className="brand-btn-accent">
            Armá tu propia caja <span aria-hidden>→</span>
          </LocalizedClientLink>
        </div>
      </header>
      <div className="content-container py-8">

      <div className="flex flex-col small:flex-row small:items-start">
        <InstantSearch
          indexName={PRODUCT_INDEX_NAME}
          searchClient={searchClient as unknown as SearchClient}
          routing
          future={{ preserveSharedStateOnUnmount: true }}
        >
          <Configure hitsPerPage={PRODUCT_LIMIT} />
          <StoreRefinements currencyCode={currencyCode} vocabulary={vocabulary} />
          <div className="w-full min-w-0">
            <StoreSearchBox />
            <StoreHits
              hitsPerPage={PRODUCT_LIMIT}
              currencyCode={currencyCode}
            />
          </div>
        </InstantSearch>
      </div>
      </div>
    </div>
  )
}

export default StoreTemplate
