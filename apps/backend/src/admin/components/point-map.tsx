import { Button, Text } from "@medusajs/ui"
import L from "leaflet"
import "leaflet/dist/leaflet.css"
import { useEffect, useRef, useState } from "react"

const CABA: [number, number] = [-34.6037, -58.3816]

type Props = {
  latitude: number | null
  longitude: number | null
  address: string
  onChange: (latitude: number, longitude: number) => void
}

/**
 * Mapa para ubicar el punto: se hace clic donde esta el comercio o se busca
 * la direccion. Usa OpenStreetMap, sin claves de API.
 */
export const PointMap = ({ latitude, longitude, address, onChange }: Props) => {
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const marker = useRef<L.CircleMarker | null>(null)
  const onChangeRef = useRef(onChange)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  onChangeRef.current = onChange

  useEffect(() => {
    if (!container.current || map.current) {
      return
    }
    const start: [number, number] = latitude !== null && longitude !== null ? [latitude, longitude] : CABA
    map.current = L.map(container.current).setView(start, 13)
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap",
    }).addTo(map.current)
    map.current.on("click", (e: L.LeafletMouseEvent) => {
      onChangeRef.current(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)))
    })
    return () => {
      map.current?.remove()
      map.current = null
      marker.current = null
    }
    // El mapa se crea una sola vez; la posicion se sincroniza en el efecto siguiente
  }, [])

  useEffect(() => {
    if (!map.current || latitude === null || longitude === null) {
      return
    }
    if (!marker.current) {
      marker.current = L.circleMarker([latitude, longitude], {
        radius: 9,
        color: "#2563eb",
        fillOpacity: 0.6,
      }).addTo(map.current)
    } else {
      marker.current.setLatLng([latitude, longitude])
    }
    map.current.panTo([latitude, longitude])
  }, [latitude, longitude])

  const search = async () => {
    setSearching(true)
    setSearchError(null)
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ar&q=${encodeURIComponent(address)}`
      const response = await fetch(url, { headers: { "Accept-Language": "es" } })
      const results: { lat: string; lon: string }[] = await response.json()
      if (!results.length) {
        setSearchError("No encontramos esa dirección. Marcá el punto haciendo clic en el mapa.")
        return
      }
      onChangeRef.current(Number(Number(results[0].lat).toFixed(6)), Number(Number(results[0].lon).toFixed(6)))
      map.current?.setZoom(16)
    } catch {
      setSearchError("No se pudo buscar la dirección. Marcá el punto haciendo clic en el mapa.")
    } finally {
      setSearching(false)
    }
  }

  return (
    <div className="flex flex-col gap-y-2">
      <div ref={container} className="h-64 w-full overflow-hidden rounded-lg border" />
      <div className="flex items-center justify-between gap-x-2">
        <Text size="small" className="text-ui-fg-subtle">
          {latitude !== null && longitude !== null
            ? `Ubicación: ${latitude}, ${longitude}`
            : "Hacé clic en el mapa donde está el comercio."}
        </Text>
        <Button
          type="button"
          size="small"
          variant="secondary"
          onClick={search}
          isLoading={searching}
          disabled={!address.trim()}
        >
          Buscar dirección
        </Button>
      </div>
      {searchError && (
        <Text size="small" className="text-ui-fg-error">
          {searchError}
        </Text>
      )}
    </div>
  )
}
