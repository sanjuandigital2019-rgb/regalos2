export type BoxSize = {
  id: string
  code: string
  name: string
  description: string | null
  max_items: number
  max_extras: number
  max_message_length: number
  box_price: number
  box_variant_id: string
}

export type BuilderProduct = {
  variant_id: string
  title: string
  thumbnail: string | null
  kind: "product" | "extra" | "card"
  price: number
  currency_code: string
  available: number
}

export type BoxRequest = {
  size_code: string
  lines: { variant_id: string; quantity: number }[]
  message?: string | null
}

export type BoxIssue = { code: string; message: string; variant_id?: string }

export type BoxQuote = {
  valid: boolean
  issues: BoxIssue[]
  currency_code: string
  totals: {
    items_count: number
    extras_count: number
    box_amount: number
    products_amount: number
    extras_amount: number
    card_amount: number
    total: number
  }
}
