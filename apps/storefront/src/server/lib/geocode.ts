import { AppError } from "../errors"
import { createHash } from "crypto"

/**
 * Direccion a coordenadas con la API de Geocoding de Google Maps. Se llama
 * desde el servidor (la clave nunca va a la tienda) y solo para Argentina.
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
  }[]
}

const PRECISE_TYPES = new Set(["ROOFTOP", "RANGE_INTERPOLATED"])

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
      precise: PRECISE_TYPES.has(best.geometry.location_type) && !best.partial_match,
    }
  }
}

let override: Geocoder | undefined

/** Solo para tests: reemplaza el geocodificador. */
export function setGeocoderForTests(geocoder: Geocoder | undefined) {
  override = geocoder
}

/** El geocodificador configurado. Sin GOOGLE_MAPS_API_KEY no hay forma de ubicar direcciones. */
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
  if (!key) {
    return async () => {
      throw new AppError(
        AppError.Types.NOT_ALLOWED,
        "Todavía no podemos calcular el envío: falta configurar Google Maps en el servidor."
      )
    }
  }
  return googleGeocoder(key)
}
