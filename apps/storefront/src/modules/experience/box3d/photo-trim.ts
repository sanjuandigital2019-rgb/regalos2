/**
 * Cuentas sobre los pixeles (RGBA) de la foto de un producto. Sin navegador ni Three.js, asi se
 * pueden probar solas.
 */

export type Bounds = { x: number; y: number; w: number; h: number }

const OPAQUE = 128
/** Cuanto puede variar un color para seguir siendo fondo (sombras suaves, compresion) */
const TOLERANCE = 22

/**
 * Vuelve transparente el fondo liso que toca los bordes y devuelve donde esta el producto. Un blanco
 * de adentro del producto no se toca. Si el fondo no es liso devuelve null y no cambia nada.
 */
export function trimBackground(data: Uint8ClampedArray, w: number, h: number): Bounds | null {
  const corners = [0, w - 1, (h - 1) * w, h * w - 1].map((i) => i * 4)
  const clear = corners.every((i) => data[i + 3] < OPAQUE)
  const bg = [0, 1, 2].map((c) => corners.reduce((n, i) => n + data[i + c], 0) / 4)
  const isBackground = (p: number) => {
    const i = p * 4
    if (data[i + 3] < OPAQUE) return true
    return !clear && [0, 1, 2].every((c) => Math.abs(data[i + c] - bg[c]) <= TOLERANCE)
  }
  if (!corners.every((i) => isBackground(i / 4))) return null

  const seen = new Uint8Array(w * h)
  const queue: number[] = []
  const visit = (p: number) => {
    if (seen[p] || !isBackground(p)) return
    seen[p] = 1
    queue.push(p)
  }
  for (let x = 0; x < w; x++) {
    visit(x)
    visit((h - 1) * w + x)
  }
  for (let y = 0; y < h; y++) {
    visit(y * w)
    visit(y * w + w - 1)
  }
  while (queue.length) {
    const p = queue.pop()!
    const x = p % w
    if (x > 0) visit(p - 1)
    if (x < w - 1) visit(p + 1)
    if (p >= w) visit(p - w)
    if (p < w * (h - 1)) visit(p + w)
  }

  let [x0, y0, x1, y1] = [w, h, -1, -1]
  for (let p = 0; p < seen.length; p++) {
    if (seen[p]) continue
    const x = p % w
    const y = (p - x) / w
    x0 = Math.min(x0, x)
    x1 = Math.max(x1, x)
    y0 = Math.min(y0, y)
    y1 = Math.max(y1, y)
  }
  const box = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }
  // Nada, o apenas una mancha: no hay producto que recortar
  if (x1 < 0 || box.w < w * 0.05 || box.h < h * 0.05) return null
  for (let p = 0; p < seen.length; p++) if (seen[p]) data[p * 4 + 3] = 0
  return box
}

/** Primer y ultimo pixel del producto en cada fila; las filas vacias copian la anterior */
export function rowEdges(data: Uint8ClampedArray, w: number, h: number): [number, number][] {
  const rows: [number, number][] = []
  for (let y = 0; y < h; y++) {
    let a = 0
    let b = w - 1
    while (a < w && data[(y * w + a) * 4 + 3] < OPAQUE) a++
    while (b >= 0 && data[(y * w + b) * 4 + 3] < OPAQUE) b--
    rows.push(a <= b ? [a, b] : (rows[y - 1] ?? [0, w - 1]))
  }
  return rows
}

/**
 * Medio ancho del producto a distintas alturas, de abajo hacia arriba, como fraccion del ancho total
 * (0,5 es el ancho completo). La mediana descarta manijas y correas finas.
 */
export function silhouette(edges: [number, number][], w: number, steps: number): number[] {
  const h = edges.length
  const half = edges.map(([a, b]) => (b - a + 1) / 2 / w)
  const reach = Math.max(1, Math.round(h * 0.015))
  return Array.from({ length: steps + 1 }, (_, i) => {
    const y = Math.round((1 - i / steps) * (h - 1))
    const near = half.slice(Math.max(0, y - reach), y + reach + 1).sort((m, n) => m - n)
    return near[Math.floor(near.length / 2)]
  })
}

/** Estira el color del borde del producto sobre el fondo de cada fila, para que no se vea el corte */
export function bleedEdges(data: Uint8ClampedArray, w: number, edges: [number, number][]) {
  edges.forEach(([a, b], y) => {
    // Unos pixeles hacia adentro: el borde mismo viene mezclado con el fondo
    const inset = Math.min(Math.round(w * 0.012) + 1, Math.floor((b - a) / 2))
    const [left, right] = [a + inset, b - inset]
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      const from = x < left ? left : x > right ? right : data[i + 3] < OPAQUE ? left : x
      if (from !== x) for (let c = 0; c < 3; c++) data[i + c] = data[(y * w + from) * 4 + c]
      data[i + 3] = 255
    }
  })
}
