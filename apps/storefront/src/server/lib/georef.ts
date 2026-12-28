import { straightLineKm } from "../domain/delivery-engine/geo"
import { AppError } from "../errors"
import type { AddressInput, Geocoder } from "./geocode"

/**
 * Direccion a coordenadas con Georef, el servicio de direcciones del Estado
 * argentino: gratis y sin clave. https://apis.datos.gob.ar/georef
 */

const ENDPOINT = "https://apis.datos.gob.ar/georef/api/direcciones"
const CABA = "02"
/** Si la misma direccion cae en lugares mas separados que esto, no se adivina cual es */
const MAX_SPREAD_KM = 0.5

type GeorefAddress = {
  nomenclatura: string
  altura: { valor: number | string | null }
  calle: { nombre: string | null }
  ubicacion: { lat: number | null; lon: number | null } | null
}

const plain = (v: string | null | undefined) =>
  (v ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\./g, "")
    .replace(/\s+/g, " ")
    .trim()

const CABA_NAMES = new Set([
  "caba",
  "capital",
  "capital federal",
  "ciudad autonoma de buenos aires",
  "ciudad autonoma buenos aires",
  "ciudad de buenos aires",
])
const PROVINCE_NAMES = new Set(["buenos aires", "provincia de buenos aires", "bs as", "pba", "gba"])

/** Georef confunde la provincia de Buenos Aires con la Ciudad si va por nombre: van por codigo. */
function provinceOf(address: AddressInput): string | undefined {
  const province = plain(address.province)
  const city = plain(address.city)
  if (CABA_NAMES.has(province)) return CABA
  if (!province || PROVINCE_NAMES.has(province)) {
    const postal = Number(/^[a-z]?(\d{4})/.exec(plain(address.postal_code))?.[1])
    if (CABA_NAMES.has(city) || city === "buenos aires" || (postal >= 1000 && postal < 1500)) return CABA
    return province ? "06" : undefined
  }
  return address.province?.trim()
}

/** Calle y altura, sin piso, entrecalles ni barrio. */
function streetLine(address: AddressInput): string {
  return (address.address_1 ?? "")
    .split(/,|\se\/|\s(?:entre|esq(?:uina)?|piso|depto|dpto|departamento|timbre)\b/i)[0]
    .replace(/\s+/g, " ")
    .trim()
}

const CATEGORY = new Set(["av", "avda", "avenida", "calle", "pje", "pasaje", "bv", "bvar", "boulevard", "diag"])

const streetName = (v: string | null) =>
  plain(v)
    .split(/[^a-z0-9]+/)
    .filter((word) => word && !CATEGORY.has(word))
    .join(" ")

/** Geocodificador de Georef. Devuelve null si la direccion no existe. */
export function georefGeocoder(fetchImpl: typeof fetch = fetch): Geocoder {
  const search = async (params: Record<string, string>): Promise<GeorefAddress[]> => {
    const url = new URL(ENDPOINT)
    for (const [key, value] of Object.entries({ ...params, max: "10" })) url.searchParams.set(key, value)
    try {
      const response = await fetchImpl(url, { signal: AbortSignal.timeout(8000) })
      // 400: no pudo leer la direccion como calle y altura
      if (response.status === 400) return []
      if (!response.ok) throw new Error(`Georef respondio ${response.status}`)
      return ((await response.json()) as { direcciones?: GeorefAddress[] }).direcciones ?? []
    } catch (e) {
      console.error("georef", e)
      throw new AppError(
        AppError.Types.UNEXPECTED_STATE,
        "No pudimos ubicar la dirección en este momento. Probá de nuevo en un rato."
      )
    }
  }

  return async (address) => {
    const direccion = streetLine(address)
    if (!direccion) return null
    const provincia = provinceOf(address)
    const city = address.city?.trim()
    const base = { direccion, ...(provincia ? { provincia } : {}) }

    let found: GeorefAddress[]
    if (provincia === CABA) {
      found = await search(base)
    } else {
      // Sin localidad caeria en cualquier calle con ese nombre del pais
      if (!city) return null
      found = await search({ ...base, departamento: city })
      if (!found.length) found = await search({ ...base, localidad: city })
    }

    const wanted = streetName(direccion.replace(/\s+(?:n[°ºro.]*\s*)?\d+\s*$/i, ""))
    const located = found.filter((d) => d.ubicacion?.lat != null && d.ubicacion?.lon != null)
    // "Alvear" es la avenida antes que Marcelo T. de Alvear
    const exact = located.filter((d) => streetName(d.calle.nombre) === wanted)
    const candidates = (exact.length ? exact : located).map((d) => ({
      latitude: d.ubicacion!.lat!,
      longitude: d.ubicacion!.lon!,
      formatted_address: d.nomenclatura,
      numbered: Number(d.altura.valor) > 0,
    }))
    if (!candidates.length) return null

    const [{ numbered, ...best }] = candidates
    const together = candidates.every((c) => straightLineKm(best, c) <= MAX_SPREAD_KM)
    return { ...best, precise: numbered && together }
  }
}
