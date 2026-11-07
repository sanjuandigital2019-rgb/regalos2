export type OpeningHourInput = {
  /** 0 = domingo ... 6 = sabado */
  weekday: number
  opens_at: string
  closes_at: string
}

export type PointAddressInput = {
  address_1: string
  city: string
  province?: string | null
  postal_code?: string | null
  country_code?: string
}

export type CreatePartnerPointInput = {
  name: string
  address: PointAddressInput
  latitude: number
  longitude: number
  prep_capacity_per_window?: number
  prep_time_minutes?: number
  contact_name?: string | null
  contact_phone?: string | null
  notes?: string | null
  is_active?: boolean
  opening_hours: OpeningHourInput[]
}

export type UpdatePartnerPointInput = { id: string } & Partial<CreatePartnerPointInput>
