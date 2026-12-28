import { createHash } from "crypto"

import { AppError } from "../errors"
import { georefGeocoder } from "./georef"

/**
 * Direccion a coordenadas, solo para Argentina y siempre desde el servidor:
 * con Georef (gratis) o con la API de Geocoding de Google Maps si hay clave.
 */

export type AddressInput = {
  address_1?: string | null
  address_2?: string | null
  city?: string | null
  province?: string | null
  postal_code?: string | null
  country_code?: string | null
}

export type GeocodeResult = {
  latitude: number
  longitude: number
  formatted_address: string
  /** false si Google solo encontro la calle o la zona, no el numero */
  precise: boolean
}

export type Geocoder = (address: AddressInput) => Promise<GeocodeResult | null>

/** Huella de la direccion: si cambia, hay que volver a geocodificar y cotizar. */
export function addressHash(a: AddressInput | null | undefined): string {
  const parts = [a?.address_1, a?.city, a?.province, a?.postal_code, a?.country_code]
    .map((p) => (p ?? "").toString().trim().toLowerCase().replace(/\s+/g, " "))
    .join("|")
  return createHash("sha256").update(parts).digest("hex").slice(0, 32)
}

export function addressLine(a: AddressInput): string {
  return [a.address_1, a.city, a.province, a.postal_code, "Argentina"]
    .map((p) => p?.toString().trim())
    .filter(Boolean)
    .join(", ")
}

type GoogleResponse = {
  status: string
  error_message?: string
  results: {
    formatted_address: string
    geometry: { location: { lat: number; lng: number }; location_type: string }
    partial_match?: boolean
    types: string[]
    address_components?: { long_name: string; types: string[] }[]
  }[]
}

const PRECISE_TYPES = new Set(["ROOFTOP", "RANGE_INTERPOLATED"])

const plain = (v: string) =>
  v
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()

/**
 * Google marca "parcial" hasta por escribir CABA o equivocarse en el codigo
 * postal. Si la calle y la altura son las que escribio el cliente, vale.
 */
function sameStreet(result: GoogleResponse["results"][number], address: AddressInput): boolean {
  const part = (type: string) => result.address_components?.find((c) => c.types.includes(type))?.long_name
  const number = part("street_number")
  const street = plain(part("route") ?? "")
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .pop()
  const words = plain(address.address_1 ?? "").split(/[^a-z0-9]+/)
  return !!number && !!street && words.includes(number) && words.includes(street)
}

/** Geocodificador de Google. Devuelve null si la direccion no existe. */
export function googleGeocoder(apiKey: string, fetchImpl: typeof fetch = fetch): Geocoder {
  return async (address) => {
    const url = new URL("https://maps.googleapis.com/maps/api/geocode/json")
    url.searchParams.set("address", addressLine(address))
    url.searchParams.set("components", "country:AR")
    url.searchParams.set("region", "ar")
    url.searchParams.set("language", "es")
    url.searchParams.set("key", apiKey)

    const response = await fetchImpl(url, { signal: AbortSignal.timeout(8000) })
    if (!response.ok) {
      throw new AppError(AppError.Types.UNEXPECTED_STATE, `Google Maps respondió ${response.status}.`)
    }
    const body = (await response.json()) as GoogleResponse
    if (body.status === "ZERO_RESULTS") {
      return null
    }
    if (body.status !== "OK" || !body.results.length) {
      // REQUEST_DENIED, OVER_QUERY_LIMIT, etc.: es un problema de configuracion, no del cliente
      throw new AppError(AppError.Types.UNEXPECTED_STATE, `Google Maps no pudo ubicar la dirección (${body.status}).`)
    }
    const [best] = body.results
    return {
      latitude: best.geometry.location.lat,
      longitude: best.geometry.location.lng,
      formatted_address: best.formatted_address,
      precise: PRECISE_TYPES.has(best.geometry.location_type) && (!best.partial_match || sameStreet(best, address)),
    }
  }
}

let override: Geocoder | undefined

/** Solo para tests: reemplaza el geocodificador. */
export function setGeocoderForTests(geocoder: Geocoder | undefined) {
  override = geocoder
}

/** Google si hay clave y responde; si no, Georef, que es gratis y no necesita cuenta. */
export function getGeocoder(): Geocoder {
  if (override) return override
  const key = process.env.GOOGLE_MAPS_API_KEY
  if (!key && process.env.NODE_ENV === "development") {
    // Solo en desarrollo local: sin clave, toda direccion cae en el Obelisco
    return async (address) => ({
      latitude: -34.6037,
      longitude: -58.3816,
      precise: true,
      formatted_address: `${addressLine(address)} (ubicación de prueba)`,
    })
  }
  const georef = georefGeocoder()
  if (!key) return georef
  const google = googleGeocoder(key)
  return async (address) => {
    try {
      return await google(address)
    } catch (e) {
      // Clave rechazada, facturacion cerrada o Google caido: la venta sigue
      console.warn("Google Maps no respondio, se usa Georef:", e instanceof Error ? e.message : "error")
      return georef(address)
    }
  }
}
