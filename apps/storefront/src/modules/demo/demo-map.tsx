"use client"

import { useEffect, useRef, useState } from "react"

import { LatLng, SAN_JUAN_CENTER } from "./data"

/* Mapa con Leaflet y OpenStreetMap, como usa Todo Envío. Leaflet se carga desde la CDN solo cuando
   aparece un mapa, así no pesa en el resto de la tienda. */

const LEAFLET_VERSION = "1.9.4"
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Leaflet = any

let leafletPromise: Promise<Leaflet> | null = null
function loadLeaflet(): Promise<Leaflet> {
  if (typeof window === "undefined") return Promise.reject(new Error("sin navegador"))
  const w = window as unknown as { L?: Leaflet }
  if (w.L) return Promise.resolve(w.L)
  if (!leafletPromise) {
    leafletPromise = new Promise((resolve, reject) => {
      const css = document.createElement("link")
      css.rel = "stylesheet"
      css.href = `https://unpkg.com/leaflet@${LEAFLET_VERSION}/dist/leaflet.css`
      document.head.appendChild(css)
      const js = document.createElement("script")
      js.src = `https://unpkg.com/leaflet@${LEAFLET_VERSION}/dist/leaflet.js`
      js.async = true
      js.onload = () => resolve(w.L)
      js.onerror = () => {
        leafletPromise = null
        reject(new Error("no se pudo cargar el mapa"))
      }
      document.head.appendChild(js)
    })
  }
  return leafletPromise
}

export type MapMarker = {
  id: string
  pos: LatLng
  kind: "point" | "home" | "moto" | "pick" | "gift"
  label?: string
  active?: boolean
}

const ICONS: Record<MapMarker["kind"], (active?: boolean) => string> = {
  point: (active) =>
    `<div style="width:34px;height:34px;border-radius:12px;background:${active ? "#fec203" : "#4e023f"};display:flex;align-items:center;justify-content:center;box-shadow:0 6px 14px -4px rgba(43,10,36,.5);border:2px solid #fbf6ee">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="${active ? "#4e023f" : "#f5e6d2"}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="9" width="18" height="12" rx="2"/><path d="M3 13h18M12 9v12M12 9c-2-4-6-4-6-1.5S10 9 12 9c2 0 6 1 6-1.5S14 5 12 9"/></svg></div>`,
  pick: (active) => ICONS.point(active),
  home: () =>
    `<div style="width:34px;height:34px;border-radius:999px;background:#fec203;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 14px -4px rgba(43,10,36,.5);border:2px solid #4e023f">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#4e023f" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg></div>`,
  gift: () =>
    `<div style="width:42px;height:42px;border-radius:14px;background:#fec203;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 7px rgba(254,194,3,.3),0 10px 18px -4px rgba(43,10,36,.6);border:2px solid #4e023f">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#4e023f" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="9" width="18" height="12" rx="2"/><path d="M3 13h18M12 9v12M12 9c-2-4-6-4-6-1.5S10 9 12 9c2 0 6 1 6-1.5S14 5 12 9"/></svg></div>`,
  moto: () =>
    `<div style="width:40px;height:40px;border-radius:999px;background:#4e023f;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 6px rgba(254,194,3,.35),0 8px 16px -4px rgba(43,10,36,.6);border:2px solid #fec203">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fec203" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="5.5" cy="17" r="3"/><circle cx="18.5" cy="17" r="3"/><path d="M8.5 17h5l3-6h-4l-2-3H8M14 6h3l1.5 5"/></svg></div>`,
}

type Props = {
  markers: MapMarker[]
  path?: LatLng[]
  /** Parte del recorrido ya hecha, de 0 a 1: se pinta en amarillo */
  progress?: number
  onMapClick?: (pos: LatLng) => void
  onMarkerClick?: (id: string) => void
  height?: number
  /** Cambia para volver a encuadrar todo */
  fitKey?: string
}

export default function DemoMap({ markers, path, progress, onMapClick, onMarkerClick, height = 320, fitKey }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<Leaflet>(null)
  const layer = useRef<Leaflet>(null)
  const handlers = useRef({ onMapClick, onMarkerClick })
  handlers.current = { onMapClick, onMarkerClick }
  const [L, setL] = useState<Leaflet>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let alive = true
    loadLeaflet()
      .then((lib) => alive && setL(() => lib))
      .catch(() => alive && setFailed(true))
    return () => {
      alive = false
    }
  }, [])

  // Crea el mapa una sola vez
  useEffect(() => {
    if (!L || !box.current || map.current) return
    const m = L.map(box.current, { zoomControl: true, attributionControl: true, scrollWheelZoom: false }).setView(
      [SAN_JUAN_CENTER.lat, SAN_JUAN_CENTER.lng],
      13
    )
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap",
    }).addTo(m)
    m.on("click", (e: { latlng: LatLng }) => handlers.current.onMapClick?.({ lat: e.latlng.lat, lng: e.latlng.lng }))
    layer.current = L.layerGroup().addTo(m)
    map.current = m
    return () => {
      m.remove()
      map.current = null
    }
  }, [L])

  // Dibuja marcadores y recorrido
  useEffect(() => {
    if (!L || !map.current || !layer.current) return
    const g = layer.current
    g.clearLayers()
    if (path && path.length > 1) {
      const pts = path.map((p) => [p.lat, p.lng])
      L.polyline(pts, { color: "#4e023f", weight: 6, opacity: 0.75 }).addTo(g)
      if (progress && progress > 0) {
        const n = Math.max(2, Math.round(pts.length * Math.min(1, progress)))
        L.polyline(pts.slice(0, n), { color: "#fec203", weight: 6, opacity: 0.95 }).addTo(g)
      }
    }
    for (const mk of markers) {
      const icon = L.divIcon({
        html: ICONS[mk.kind](mk.active),
        className: "",
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      })
      const marker = L.marker([mk.pos.lat, mk.pos.lng], { icon, zIndexOffset: mk.kind === "moto" || mk.kind === "gift" ? 1000 : 0 }).addTo(g)
      if (mk.label) marker.bindTooltip(mk.label, { direction: "top", offset: [0, -18] })
      marker.on("click", () => handlers.current.onMarkerClick?.(mk.id))
    }
  }, [L, markers, path, progress])

  // Encuadra cuando cambia lo importante (no en cada paso de la animación)
  useEffect(() => {
    if (!L || !map.current) return
    // Con recorrido se encuadra el viaje (punto que sale y destino); si no, todos los puntos
    const focus = path && path.length > 1 ? markers.filter((m) => m.kind === "home" || m.active) : markers.filter((m) => m.kind !== "moto" && m.kind !== "gift")
    const pts = [...focus.map((m) => [m.pos.lat, m.pos.lng]), ...(path ?? []).map((p) => [p.lat, p.lng])]
    if (pts.length >= 2) map.current.fitBounds(pts, { padding: [36, 36], maxZoom: 15 })
    else if (pts.length === 1) map.current.setView(pts[0], 14)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [L, fitKey])

  if (failed) {
    return (
      <div style={{ height }} className="flex items-center justify-center rounded-2xl bg-[var(--brand-stone)] p-6 text-center text-small-regular text-ui-fg-subtle">
        No se pudo cargar el mapa. Revisá la conexión; el recorrido sigue funcionando igual.
      </div>
    )
  }
  return <div ref={box} style={{ height }} className="relative z-0 w-full overflow-hidden rounded-2xl bg-[var(--brand-stone)]" />
}

/** Punto a lo largo del recorrido, según el avance de 0 a 1. */
export function pointAlong(path: LatLng[], t: number): LatLng {
  if (!path.length) return { lat: 0, lng: 0 }
  if (path.length === 1 || t <= 0) return path[0]
  if (t >= 1) return path[path.length - 1]
  const f = t * (path.length - 1)
  const i = Math.floor(f)
  const k = f - i
  const a = path[i]
  const b = path[i + 1]
  return { lat: a.lat + (b.lat - a.lat) * k, lng: a.lng + (b.lng - a.lng) * k }
}
