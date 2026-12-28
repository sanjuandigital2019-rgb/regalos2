import type { Gift } from "../catalog"
import { trimBackground, type Bounds } from "./photo-trim"

/**
 * La foto de portada del producto, lista para usar en el dibujo 3D: sin el fondo liso y recortada
 * al producto. Se carga una sola vez por foto.
 */

export type ProductPhoto = {
  /** La foto recortada; donde habia fondo liso queda transparente */
  canvas: HTMLCanvasElement
  /** Se pudo separar el producto del fondo */
  cutout: boolean
}

const MAX_SIDE = 768
const TIMEOUT_MS = 4000

const ready = new Map<string, ProductPhoto | null>()
const loading = new Map<string, Promise<void>>()

/** Los dibujos de muestra (.svg) no se usan: esas formas ya estan dibujadas en 3D */
const photoUrl = (gift: Gift) =>
  gift.photo !== false && gift.thumbnail && !/\.svg(\?|$)/i.test(gift.thumbnail) ? gift.thumbnail : null

/** La foto ya cargada, o null si no hay, no se uso o fallo (queda el dibujo con los colores) */
export function photoOf(gift: Gift): ProductPhoto | null {
  const url = photoUrl(gift)
  return url ? (ready.get(url) ?? null) : null
}

function prepare(img: HTMLImageElement): ProductPhoto | null {
  const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight))
  const w = Math.round(img.naturalWidth * scale)
  const h = Math.round(img.naturalHeight * scale)
  if (w < 8 || h < 8) return null
  const full = document.createElement("canvas")
  full.width = w
  full.height = h
  const g = full.getContext("2d", { willReadFrequently: true })
  if (!g) return null
  g.drawImage(img, 0, 0, w, h)
  const pixels = g.getImageData(0, 0, w, h)
  const bounds: Bounds | null = trimBackground(pixels.data, w, h)
  if (!bounds) return { canvas: full, cutout: false }
  g.putImageData(pixels, 0, 0)
  const canvas = document.createElement("canvas")
  canvas.width = bounds.w
  canvas.height = bounds.h
  canvas.getContext("2d")?.drawImage(full, -bounds.x, -bounds.y)
  return { canvas, cutout: true }
}

function load(url: string): Promise<void> {
  const current = loading.get(url)
  if (current) return current
  const task = (async () => {
    try {
      const img = new Image()
      // Sin esto el navegador no deja leer los pixeles de una foto de otro dominio
      img.crossOrigin = "anonymous"
      img.src = url
      await img.decode()
      ready.set(url, prepare(img))
    } catch {
      // Que un corte de red no la deje sin foto para siempre: el proximo intento la vuelve a pedir
      loading.delete(url)
    }
  })()
  loading.set(url, task)
  return task
}

/** Carga las fotos de estos regalos. No espera de mas: si tardan, se dibuja sin foto. */
export async function loadPhotos(gifts: (Gift | undefined)[]): Promise<void> {
  const urls = gifts.map((g) => g && photoUrl(g)).filter((u): u is string => !!u)
  if (!urls.length) return
  await Promise.race([Promise.all(urls.map(load)), new Promise((r) => setTimeout(r, TIMEOUT_MS))])
}
