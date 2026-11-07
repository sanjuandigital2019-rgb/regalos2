export type Coordinates = {
  latitude: number
  longitude: number
}

const EARTH_RADIUS_KM = 6371

/** Distancia en linea recta (haversine) en kilometros. */
export function straightLineKm(a: Coordinates, b: Coordinates): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(b.latitude - a.latitude)
  const dLng = toRad(b.longitude - a.longitude)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h))
}

/**
 * Estimacion de distancia por calle a partir de la linea recta.
 * Cuando se integre Google Maps, el motor recibe la distancia real en su lugar.
 */
export function roadDistanceKm(
  a: Coordinates,
  b: Coordinates,
  roadFactor: number
): number {
  return Math.round(straightLineKm(a, b) * roadFactor * 100) / 100
}
