"use client"

import { useCallback } from "react"

import { giftByHandle } from "./catalog"

/**
 * Fotos de los productos: las que se cargan desde el admin de Medusa (quedan en
 * el bucket y llegan como thumbnail del producto). Sin foto, el dibujo de muestra.
 */
export function usePhotos() {
  const src = useCallback(
    (handle: string, fallback?: string | null) =>
      giftByHandle(handle)?.thumbnail ?? fallback ?? `/productos/${handle}.svg`,
    []
  )
  return { src }
}

/** Imagen de un producto: la foto cargada, y si no hay, el dibujo */
export function GiftImage({ handle, className, alt = "" }: { handle: string; className?: string; alt?: string }) {
  const { src } = usePhotos()
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src(handle)} alt={alt} className={`object-cover ${className ?? ""}`} />
}
