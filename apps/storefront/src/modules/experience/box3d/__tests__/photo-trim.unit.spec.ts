import { bleedEdges, rowEdges, silhouette, trimBackground } from "../photo-trim"

type Rgb = [number, number, number]

/** Imagen de w x h pintada con una funcion */
function image(w: number, h: number, paint: (x: number, y: number) => Rgb) {
  const data = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set([...paint(x, y), 255], (y * w + x) * 4)
  return data
}
const WHITE: Rgb = [255, 255, 255]
const BLUE: Rgb = [20, 60, 160]
const inside = (x: number, y: number) => x >= 6 && x < 14 && y >= 4 && y < 36

describe("recorte de la foto para el 3D", () => {
  it("saca el fondo liso y encuentra el producto, sin tocar los blancos de adentro", () => {
    const data = image(20, 40, (x, y) => (inside(x, y) && !(x === 10 && y === 20) ? BLUE : WHITE))
    expect(trimBackground(data, 20, 40)).toEqual({ x: 6, y: 4, w: 8, h: 32 })
    expect(data[3]).toBe(0)
    expect(data[(20 * 20 + 10) * 4 + 3]).toBe(255)
  })

  it("con fondo que no es liso, o sin producto, deja la foto como esta", () => {
    const scene = image(20, 40, (x, y) => (x < 10 ? BLUE : y < 20 ? WHITE : [200, 30, 30]))
    expect(trimBackground(scene, 20, 40)).toBeNull()
    expect(scene[3]).toBe(255)
    expect(trimBackground(image(20, 40, () => WHITE), 20, 40)).toBeNull()
  })

  it("arma el contorno de abajo hacia arriba y tapa el fondo con el color del borde", () => {
    // Cuerpo ancho abajo, cuello angosto arriba
    const data = image(20, 40, (x, y) => (y >= 20 || (x >= 6 && x < 14) ? BLUE : WHITE))
    for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) if (x < 6 || x >= 14) data[(y * 20 + x) * 4 + 3] = 0
    const edges = rowEdges(data, 20, 40)
    const outline = silhouette(edges, 20, 10)
    expect(outline[0]).toBeCloseTo(0.5)
    expect(outline[10]).toBeCloseTo(0.2)
    bleedEdges(data, 20, edges)
    expect(Array.from(data.slice(0, 4))).toEqual([...BLUE, 255])
  })
})
