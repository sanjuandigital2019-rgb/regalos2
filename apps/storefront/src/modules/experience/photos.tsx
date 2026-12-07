"use client"

import { useCallback, useEffect, useState } from "react"

/**
 * Fotos propias de los productos, cargadas desde el panel. En la demo quedan guardadas en este
 * navegador; con la tienda en línea se suben desde el administrador y las ve todo el mundo.
 */
const KEY = "regalaria-fotos"
const EVENT = "regalaria-fotos"

type Photos = Record<string, string>

function read(): Photos {
  try {
    return JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Photos
  } catch {
    return {}
  }
}

export function usePhotos() {
  const [photos, setPhotos] = useState<Photos>({})
  useEffect(() => {
    const load = () => setPhotos(read())
    load()
    window.addEventListener(EVENT, load)
    window.addEventListener("storage", load)
    return () => {
      window.removeEventListener(EVENT, load)
      window.removeEventListener("storage", load)
    }
  }, [])

  /** Devuelve false si no hay lugar en el navegador */
  const save = useCallback((handle: string, dataUrl: string | null) => {
    const next = read()
    if (dataUrl) next[handle] = dataUrl
    else delete next[handle]
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      return false
    }
    window.dispatchEvent(new Event(EVENT))
    return true
  }, [])

  const src = useCallback((handle: string, fallback?: string | null) => photos[handle] ?? fallback ?? `/productos/${handle}.svg`, [photos])

  return { photos, save, src }
}

/** Achica la foto a un cuadrado de 700 px antes de guardarla */
export async function resizePhoto(file: File, size = 700): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const c = document.createElement("canvas")
    c.width = c.height = size
    const g = c.getContext("2d")!
    const side = Math.min(img.width, img.height)
    g.fillStyle = "#fbf6ee"
    g.fillRect(0, 0, size, size)
    g.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size)
    return c.toDataURL("image/jpeg", 0.82)
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Imagen de un producto: la foto cargada, y si no hay, el dibujo */
export function GiftImage({ handle, className, alt = "" }: { handle: string; className?: string; alt?: string }) {
  const { src } = usePhotos()
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src(handle)} alt={alt} className={`object-cover ${className ?? ""}`} />
}
