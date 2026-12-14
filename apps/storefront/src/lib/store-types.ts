/**
 * Tipos de la tienda. Conservan la forma que tenian con Medusa, el motor anterior (los mismos
 * nombres de campo) para que las pantallas no cambien; los arma el servidor
 * en src/server/store/*. Precios en pesos como unidad mayor.
 */
/* eslint-disable @typescript-eslint/no-namespace */
export namespace HttpTypes {
  export type Metadata = Record<string, unknown> | null

  export type StoreRegion = {
    id: string
    name: string
    currency_code: string
    countries?: { iso_2?: string; display_name?: string; name?: string }[]
  }

  export type StoreProductImage = { id: string; url: string; rank?: number }

  export type StoreProductOptionValue = { id: string; value: string; option_id?: string | null }

  export type StoreProductOption = {
    id: string
    title: string
    values?: StoreProductOptionValue[]
  }

  export type StoreCalculatedPrice = {
    calculated_amount: number | null
    original_amount: number | null
    currency_code: string | null
    calculated_price?: { price_list_type?: string | null } | null
  }

  export type StoreProductVariant = {
    id: string
    title: string | null
    sku: string | null
    product_id?: string
    product?: StoreProduct | null
    options?: StoreProductOptionValue[] | null
    calculated_price?: StoreCalculatedPrice | null
    inventory_quantity?: number | null
    manage_inventory?: boolean | null
    allow_backorder?: boolean | null
    images?: StoreProductImage[] | null
    thumbnail?: string | null
    metadata?: Metadata
  }

  export type StoreProductTag = { id: string; value: string }

  export type StoreProductCategory = {
    id: string
    name: string
    handle: string
    description?: string | null
    parent_category?: StoreProductCategory | null
    parent_category_id?: string | null
    category_children?: StoreProductCategory[]
    products?: StoreProduct[]
    rank?: number
  }

  export type StoreCollection = {
    id: string
    title: string
    handle: string
    products?: StoreProduct[]
  }

  export type StoreProduct = {
    id: string
    handle: string
    title: string
    subtitle?: string | null
    description?: string | null
    thumbnail?: string | null
    images?: StoreProductImage[] | null
    options?: StoreProductOption[] | null
    variants?: StoreProductVariant[] | null
    tags?: StoreProductTag[] | null
    categories?: StoreProductCategory[] | null
    collection?: StoreCollection | null
    collection_id?: string | null
    metadata?: Metadata
    created_at?: string | null
    type?: { value: string } | null
    material?: string | null
    origin_country?: string | null
    weight?: number | null
    length?: number | null
    width?: number | null
    height?: number | null
  }

  export type StoreProductListParams = {
    limit?: number
    offset?: number
    id?: string | string[]
    handle?: string
    q?: string
    category_id?: string | string[]
    collection_id?: string | string[]
    tag_id?: string | string[]
    order?: string
    fields?: string
    region_id?: string
    is_giftcard?: boolean
  }

  export type FindParams = { limit?: number; offset?: number; fields?: string; order?: string }

  export type StoreCartAddress = {
    id?: string
    first_name?: string | null
    last_name?: string | null
    address_1?: string | null
    address_2?: string | null
    company?: string | null
    city?: string | null
    province?: string | null
    postal_code?: string | null
    country_code?: string | null
    phone?: string | null
  }

  export type StoreCartLineItem = {
    id: string
    title: string
    subtitle?: string | null
    product_title?: string | null
    product_handle?: string | null
    product_id?: string | null
    variant_id?: string | null
    variant_title?: string | null
    variant_sku?: string | null
    variant?: StoreProductVariant
    product?: StoreProduct | null
    thumbnail?: string | null
    quantity: number
    unit_price: number
    subtotal?: number
    total?: number
    original_total?: number
    metadata?: Metadata
    created_at?: string | null
  }

  export type StoreShippingMethod = {
    id: string
    name: string
    amount: number
    total?: number
    shipping_option_id?: string | null
    data?: Record<string, unknown> | null
  }

  export type StoreCart = {
    id: string
    email?: string | null
    customer_id?: string | null
    region_id?: string | null
    region?: StoreRegion | null
    currency_code: string
    items?: StoreCartLineItem[] | null
    shipping_address?: StoreCartAddress | null
    billing_address?: StoreCartAddress | null
    shipping_methods?: StoreShippingMethod[] | null
    promotions?: { id: string; code?: string | null; is_automatic?: boolean }[] | null
    payment_collection?: {
      payment_sessions?: { id: string; provider_id: string; status: string; data?: Record<string, unknown> }[]
    } | null
    metadata?: Metadata
    item_total?: number
    item_subtotal?: number
    subtotal?: number
    total?: number
    shipping_total?: number
    shipping_subtotal?: number
    discount_total?: number
    tax_total?: number
    original_total?: number
    gift_card_total?: number
    created_at?: string | null
  }

  export type StoreCustomerAddress = StoreCartAddress & {
    id: string
    is_default_shipping?: boolean
    is_default_billing?: boolean
    address_name?: string | null
  }

  export type StoreCustomer = {
    id: string
    email: string
    first_name: string | null
    last_name: string | null
    phone?: string | null
    has_password?: boolean
    addresses: StoreCustomerAddress[]
    orders?: StoreOrder[]
    created_at?: string | null
  }

  export type StoreUpdateCustomer = { first_name?: string; last_name?: string; phone?: string }

  export type StoreUpdateCustomerAddress = Omit<StoreCartAddress, "id">

  export type StoreOrderLineItem = StoreCartLineItem

  export type StoreOrder = {
    id: string
    display_id: number
    email: string
    status: string
    payment_status: string
    fulfillment_status: string
    currency_code: string
    created_at: string
    items: StoreOrderLineItem[] | null
    shipping_address?: StoreCartAddress | null
    billing_address?: StoreCartAddress | null
    shipping_methods?: StoreShippingMethod[] | null
    payment_collections?:
      | { payments?: { id: string; provider_id: string; amount: number; created_at?: string }[] }[]
      | null
    metadata?: Metadata
    item_total?: number
    item_subtotal?: number
    subtotal: number
    total: number
    shipping_total: number
    shipping_subtotal?: number
    discount_total: number
    tax_total: number
    original_total?: number
    gift_card_total?: number
    customer_id?: string | null
  }
}

/** La tienda vende solo en Argentina, en pesos. */
export const ARGENTINA: HttpTypes.StoreRegion = {
  id: "ar",
  name: "Argentina",
  currency_code: "ars",
  countries: [{ iso_2: "ar", display_name: "Argentina", name: "Argentina" }],
}
