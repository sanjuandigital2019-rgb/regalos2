/**
 * Datos de las demos de recorrido: productos de muestra, puntos de San Juan y la tarifa de Todo Envío.
 * Todo es de ejemplo, salvo la formula de la tarifa, que es la misma que usa Todo Envío hoy.
 */

export type DemoProduct = {
  handle: string
  title: string
  price: number
  kind: "product" | "extra"
  /** Para qué sirve, en pocas palabras: lo usa el asistente para explicar la sugerencia */
  tags: string[]
  /** Lugar que ocupa en la caja: 1 normal, 2 grande */
  size: number
  /** Unidades en cada punto (del catalogo de muestra) */
  stock: { centro: number; norte: number; sur: number }
}

export const PRODUCTS: DemoProduct[] = [
  { handle: "chocolate-premium", title: "Chocolate Premium", price: 4500, kind: "product", tags: ["dulce", "cumpleanos", "agradecer"], size: 1, stock: { centro: 10, norte: 5, sur: 0 } },
  { handle: "alfajores-artesanales", title: "Alfajores artesanales x6", price: 3800, kind: "product", tags: ["dulce", "cumpleanos", "celebrar"], size: 1, stock: { centro: 15, norte: 10, sur: 8 } },
  { handle: "vela-aromatica-vainilla", title: "Vela aromática de vainilla", price: 6000, kind: "product", tags: ["bienestar", "mama", "pareja", "cumpleanos"], size: 1, stock: { centro: 6, norte: 8, sur: 3 } },
  { handle: "taza-ceramica", title: "Taza de cerámica pintada", price: 7000, kind: "product", tags: ["cafe", "amigos", "cumpleanos"], size: 1, stock: { centro: 5, norte: 5, sur: 2 } },
  { handle: "suculenta-maceta", title: "Suculenta en maceta", price: 5500, kind: "product", tags: ["plantas", "agradecer", "mama"], size: 1, stock: { centro: 3, norte: 6, sur: 0 } },
  { handle: "vino-malbec-reserva", title: "Vino Malbec Reserva", price: 12000, kind: "product", tags: ["vinos", "pareja", "aniversario", "celebrar"], size: 2, stock: { centro: 4, norte: 0, sur: 10 } },
  { handle: "globo-metalizado", title: "Globo metalizado", price: 1200, kind: "extra", tags: ["cumpleanos"], size: 0, stock: { centro: 20, norte: 20, sur: 20 } },
  { handle: "mono-papel-especial", title: "Papel especial de regalo", price: 900, kind: "extra", tags: [], size: 0, stock: { centro: 40, norte: 40, sur: 40 } },
]

export const productByHandle = (handle: string) => PRODUCTS.find((p) => p.handle === handle)
export const productImage = (handle: string) => `/productos/${handle}.svg`

export const BOX_SIZES = [
  { code: "S", name: "Chica", capacity: 2, price: 1800 },
  { code: "M", name: "Mediana", capacity: 3, price: 2500 },
  { code: "L", name: "Grande", capacity: 5, price: 3500 },
] as const
export type BoxCode = (typeof BOX_SIZES)[number]["code"]
export const boxBySize = (code: BoxCode) => BOX_SIZES.find((b) => b.code === code)!

export const RIBBONS = [
  { id: "ciruela", name: "Cinta ciruela", color: "#4e023f" },
  { id: "dorado", name: "Cinta dorada", color: "#d9a520" },
  { id: "natural", name: "Cinta natural", color: "#c9a77c" },
] as const
export const FILLINGS = [
  { id: "kraft", name: "Viruta kraft", color: "#c8a46e" },
  { id: "ciruela", name: "Papel ciruela", color: "#7a1a64" },
  { id: "dorado", name: "Papel dorado", color: "#e6b93c" },
] as const

/** Monto de ejemplo para el envío gratis en San Juan: todavía no está aprobado. */
export const FREE_SHIPPING_FROM = 25000

export type LatLng = { lat: number; lng: number }

/** Puntos de stock de ejemplo en el Gran San Juan (nombres y ubicaciones a confirmar). */
export const STOCK_POINTS = [
  { id: "centro", name: "Punto Centro", address: "Zona Plaza 25 de Mayo, Capital", pos: { lat: -31.5372, lng: -68.5262 }, hours: "Lun a sáb · 9 a 21 h" },
  { id: "norte", name: "Punto Norte", address: "Chimbas", pos: { lat: -31.4985, lng: -68.5305 }, hours: "Lun a sáb · 10 a 20 h" },
  { id: "sur", name: "Punto Sur", address: "Rawson", pos: { lat: -31.5655, lng: -68.5245 }, hours: "Lun a sáb · 10 a 20 h" },
] as const
export type StockPointId = (typeof STOCK_POINTS)[number]["id"]
export const pointById = (id: StockPointId) => STOCK_POINTS.find((p) => p.id === id)!

/** Direcciones de ejemplo para probar el envío rápido; también se puede tocar el mapa. */
export const SAMPLE_ADDRESSES = [
  { label: "Desamparados", detail: "Calle de ejemplo 1234, Desamparados", pos: { lat: -31.5395, lng: -68.5625 } },
  { label: "Santa Lucía", detail: "Calle de ejemplo 560, Santa Lucía", pos: { lat: -31.5405, lng: -68.4955 } },
  { label: "Rivadavia", detail: "Calle de ejemplo 2100, Rivadavia", pos: { lat: -31.5285, lng: -68.5905 } },
]

export const SAN_JUAN_CENTER: LatLng = { lat: -31.5375, lng: -68.536 }

export const DELIVERY_SLOTS = [
  { id: "manana", name: "Mañana", hours: "9 a 13 h" },
  { id: "tarde", name: "Tarde", hours: "14 a 18 h" },
  { id: "noche", name: "Noche", hours: "21 a 23 h" },
] as const
export type SlotId = (typeof DELIVERY_SLOTS)[number]["id"]

/**
 * Tarifa de Todo Envío (la misma de todoenvio, types/index.ts → costoDeliveryPorDistancia):
 * hasta 3 km, precios fijos; desde 3,1 km, km × $800 de día o $900 de noche (21 a 2 h), en moto.
 */
const SHORT_TRIP_TIERS = [
  { maxKm: 1.0, price: 1000 },
  { maxKm: 1.5, price: 1500 },
  { maxKm: 2.0, price: 2000 },
  { maxKm: 2.5, price: 2200 },
  { maxKm: 3.0, price: 2500 },
]
export const TODO_ENVIO_RATE = { day: 800, night: 900 }

export function todoEnvioPrice(km: number, night: boolean): number {
  const rounded = Math.round(km * 10) / 10
  if (!Number.isFinite(rounded) || rounded <= 0) return 0
  const tier = SHORT_TRIP_TIERS.find((t) => rounded <= t.maxKm)
  if (tier) return tier.price
  return Math.round(rounded * (night ? TODO_ENVIO_RATE.night : TODO_ENVIO_RATE.day))
}

export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371
  const rad = (d: number) => (d * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

export function nearestPoint(pos: LatLng) {
  return [...STOCK_POINTS].sort((a, b) => haversineKm(a.pos, pos) - haversineKm(b.pos, pos))[0]
}

export type Route = { km: number; minutes: number; path: LatLng[]; real: boolean }

/** Recorrido real por calles (OSRM, el mismo servicio que usa Todo Envío); si no responde, línea recta. */
export async function fetchRoute(from: LatLng, to: LatLng): Promise<Route> {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 6000)
    const res = await fetch(url, { signal: ctrl.signal })
    clearTimeout(timer)
    const json = await res.json()
    const r = json?.routes?.[0]
    if (r?.geometry?.coordinates?.length) {
      return {
        km: r.distance / 1000,
        minutes: Math.max(5, Math.round(r.duration / 60)),
        path: r.geometry.coordinates.map(([lng, lat]: [number, number]) => ({ lat, lng })),
        real: true,
      }
    }
  } catch {
    // sin conexión al servicio de rutas: se estima
  }
  const km = haversineKm(from, to) * 1.3
  return { km, minutes: Math.max(5, Math.round(km * 3)), path: [from, to], real: false }
}

export const money = (n: number) => `$ ${Math.round(n).toLocaleString("es-AR")}`

/** Estados de un envío en Todo Envío, con el texto que ve el comprador. */
export const TODO_ENVIO_STATES = [
  { id: "ofertado", label: "Buscando repartidor", detail: "Todo Envío le ofrece el viaje al repartidor más cercano." },
  { id: "en_camino_origen", label: "Repartidor en camino al punto", detail: "Aceptó el viaje y va a buscar el regalo." },
  { id: "recogido", label: "Regalo retirado", detail: "Retiró la caja en el punto." },
  { id: "en_camino_destino", label: "En camino", detail: "Va hacia la dirección de entrega." },
  { id: "entregado", label: "Entregado", detail: "Entregó con el código de 4 números." },
] as const
