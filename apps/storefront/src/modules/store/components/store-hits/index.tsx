"use client"

import type { Hit } from "instantsearch.js"
import { useEffect, useRef } from "react"
import { useHits, useInstantSearch } from "react-instantsearch"

import useSearchSettled from "@lib/hooks/use-search-settled"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Text } from "@modules/common/components/ui"
import { usePhotos } from "@modules/experience/photos"
import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"
import SearchPagination from "./pagination"
import HitPrice, { HitPricing } from "./price"

type ProductHit = Hit<
  {
    title: string | null
    handle: string | null
    thumbnail: string | null
  } & HitPricing
>

type StoreHitsProps = {
  hitsPerPage: number
  currencyCode: string
}

const StoreHits = ({ hitsPerPage, currencyCode }: StoreHitsProps) => {
  const { items } = useHits<ProductHit>()
  const { src } = usePhotos()
  const { status, error, indexUiState } = useInstantSearch()
  const { isSearching, hasNoResultsYet } = useSearchSettled()

  const { page, ...refinements } = indexUiState
  const currentPage = page ?? 1
  const refinementKey = JSON.stringify(refinements)

  const settled = useRef({ page: currentPage, refinementKey })

  useEffect(() => {
    if (!isSearching) {
      settled.current = { page: currentPage, refinementKey }
    }
  }, [isSearching, currentPage, refinementKey])

  const isPagingOnly =
    refinementKey === settled.current.refinementKey &&
    currentPage !== settled.current.page

  const showSkeleton = hasNoResultsYet || (isSearching && isPagingOnly)

  if (status === "error") {
    return (
      <Text
        className="py-16 text-center text-ui-fg-error"
        data-testid="products-error"
      >
        Couldn&apos;t load products
        {error?.message ? `: ${error.message}` : "."}
      </Text>
    )
  }

  return (
    <>
      {showSkeleton ? (
        <SkeletonProductGrid numberOfProducts={hitsPerPage} />
      ) : !items.length ? (
        <Text
          className="py-16 text-center text-ui-fg-subtle"
          data-testid="no-products"
        >
          No hay productos con estos filtros.
        </Text>
      ) : (
        <ul
          className="grid w-full grid-cols-2 gap-4 small:grid-cols-3 small:gap-6 medium:grid-cols-4"
          data-testid="products-list"
        >
          {items.map((hit, i) =>
            hit.handle ? (
              <li key={hit.objectID} className="xp-rise" style={{ animationDelay: `${i * 50}ms` }}>
                <LocalizedClientLink
                  href={`/products/${hit.handle}`}
                  className="group flex h-full flex-col overflow-hidden rounded-[26px] bg-white shadow-[0_24px_50px_-38px_rgba(43,10,36,0.6)] ring-1 ring-[var(--brand-line)] transition duration-300 hover:-translate-y-1.5 hover:shadow-[0_36px_60px_-34px_rgba(43,10,36,0.65)] hover:ring-2 hover:ring-[var(--brand-accent)]"
                >
                  <div data-testid="product-wrapper" className="flex h-full flex-col">
                    <div className="relative aspect-square overflow-hidden bg-[var(--brand-stone)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={src(hit.handle, hit.thumbnail)}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
                      />
                      <span className="absolute inset-x-3 bottom-3 translate-y-3 rounded-full bg-[var(--brand-primary)] py-2 text-center text-xs font-bold text-[var(--brand-accent)] opacity-0 transition group-hover:translate-y-0 group-hover:opacity-100">
                        Ver regalo →
                      </span>
                    </div>
                    <div className="flex flex-1 flex-col gap-1 p-4">
                      <Text className="font-serif-xp text-xl font-semibold leading-tight text-[var(--brand-ink)]" data-testid="product-title">
                        {hit.title}
                      </Text>
                      <div className="mt-auto flex items-center gap-2 pt-1 text-lg font-bold text-[var(--brand-primary)] [&_*]:!text-[var(--brand-primary)]">
                        <HitPrice hit={hit} currencyCode={currencyCode} />
                      </div>
                    </div>
                  </div>
                </LocalizedClientLink>
              </li>
            ) : null
          )}
        </ul>
      )}
      <SearchPagination />
    </>
  )
}

export default StoreHits
