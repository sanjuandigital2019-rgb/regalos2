import { useQuery } from "@tanstack/react-query"
import { sdk } from "../../lib/sdk"
import { StockOverview } from "../../lib/types"

export const useStockOverview = (params: { q?: string; lowOnly?: boolean } = {}) =>
  useQuery({
    queryKey: ["stock", "overview", params.q ?? "", !!params.lowOnly],
    queryFn: () => {
      const search = new URLSearchParams()
      if (params.q) {
        search.set("q", params.q)
      }
      if (params.lowOnly) {
        search.set("low_only", "true")
      }
      return sdk.client.fetch<StockOverview>(`/admin/stock?${search.toString()}`)
    },
  })
