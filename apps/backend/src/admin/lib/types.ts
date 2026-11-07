export type OpeningHour = {
  id?: string
  weekday: number
  opens_at: string
  closes_at: string
}

export type PointAddress = {
  address_1: string | null
  city: string | null
  province: string | null
  postal_code: string | null
  country_code: string | null
}

export type PartnerPoint = {
  id: string
  name: string
  latitude: number
  longitude: number
  prep_capacity_per_window: number
  prep_time_minutes: number
  contact_name: string | null
  contact_phone: string | null
  notes: string | null
  is_active: boolean
  opening_hours: OpeningHour[]
  stock_location: { id: string; name: string; address: PointAddress | null } | null
}

export type StockLocationSummary = {
  id: string
  name: string
  partner_point_id: string
  is_active: boolean
}

export type StockLevel = {
  stocked: number
  reserved: number
  available: number
  min_quantity: number | null
  target_quantity: number | null
  low: boolean
}

export type StockItemRow = {
  id: string
  sku: string | null
  title: string
  product_id: string | null
  thumbnail: string | null
  default_threshold: { min_quantity: number; target_quantity: number } | null
  levels: Record<string, StockLevel>
}

export type StockOverview = {
  locations: StockLocationSummary[]
  items: StockItemRow[]
  count: number
}

export type ReplenishmentLine = {
  inventory_item_id: string
  location_id: string
  title: string
  sku: string | null
  location_name: string
  available: number
  min_quantity: number
  target_quantity: number
  suggested: number
}

export type StockMovement = {
  id: string
  kind: string
  kind_label: string
  item_title: string
  item_sku: string | null
  location_name: string
  quantity_delta: number
  quantity_after: number
  reference: string | null
  note: string | null
  created_at: string
}

export type DeliveryStatus =
  | "scheduled"
  | "received"
  | "preparing"
  | "ready_for_pickup"
  | "shipped"
  | "delivered"
  | "problem"
  | "cancelled"

export type DeliveryItem = {
  title: string
  quantity: number
  role: "box" | "product" | "extra" | "card" | "single"
  box_id: string | null
  message: string | null
}

export type DeliveryEvent = {
  id: string
  from_status: DeliveryStatus | null
  to_status: DeliveryStatus
  note: string | null
  created_at: string
}

export type Delivery = {
  id: string
  order_id: string
  order_display_id: number | null
  status: DeliveryStatus
  status_label: string
  previous_status: DeliveryStatus | null
  pickup_name: string
  pickup_address: string | null
  scheduled_date: string
  window_starts_at: string
  window_ends_at: string
  recipient_name: string
  recipient_phone: string | null
  address: { address_1?: string | null; city?: string | null; province?: string | null; postal_code?: string | null }
  special_instructions: string | null
  items: { lines: DeliveryItem[] }
  currency_code: string
  estimated_cost: number | string
  actual_cost: number | string | null
  carrier_name: string | null
  tracking_url: string | null
  problem_reason: string | null
  guardian_user_id: string | null
  events: DeliveryEvent[]
  created_at: string
}
