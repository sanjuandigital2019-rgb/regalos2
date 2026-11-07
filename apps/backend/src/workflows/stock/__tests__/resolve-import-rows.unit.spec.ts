import { resolveImportRows } from "../resolve-import-rows"
import { StockContext } from "../steps/load-stock-context"

const context: StockContext = {
  levels: [],
  item_labels: { iitem_choco: "Chocolate Premium (CHOCO-PREMIUM)" },
  sku_index: { "CHOCO-PREMIUM": "iitem_choco", "VINO-MALBEC": "iitem_vino" },
  locations: [
    { id: "sloc_centro", name: "Punto Centro" },
    { id: "sloc_norte", name: "Punto Norte" },
  ],
}

describe("resolveImportRows", () => {
  it("traduce sku y punto (por nombre sin importar mayusculas ni tildes, o por id)", () => {
    const { items, errors } = resolveImportRows(
      [
        { line: 2, sku: "CHOCO-PREMIUM", location: "punto centro", quantity: 10, mode: "set" },
        { line: 3, sku: "VINO-MALBEC", location: "sloc_norte", quantity: 2, mode: "add" },
      ],
      context
    )
    expect(errors).toEqual([])
    expect(items).toEqual([
      { inventory_item_id: "iitem_choco", location_id: "sloc_centro", mode: "set", quantity: 10 },
      { inventory_item_id: "iitem_vino", location_id: "sloc_norte", mode: "add", quantity: 2 },
    ])
  })

  it("informa sku o puntos inexistentes y filas repetidas al fijar", () => {
    const { items, errors } = resolveImportRows(
      [
        { line: 2, sku: "NOEXISTE", location: "Punto Centro", quantity: 1, mode: "set" },
        { line: 3, sku: "CHOCO-PREMIUM", location: "Punto Sur", quantity: 1, mode: "set" },
        { line: 4, sku: "CHOCO-PREMIUM", location: "Punto Norte", quantity: 1, mode: "set" },
        { line: 5, sku: "CHOCO-PREMIUM", location: "Punto Norte", quantity: 3, mode: "set" },
      ],
      context
    )
    expect(items).toHaveLength(1)
    expect(errors).toEqual([
      'Línea 2: no existe un producto con sku "NOEXISTE".',
      'Línea 3: no existe el punto "Punto Sur".',
      'Línea 5: el sku "CHOCO-PREMIUM" ya aparece para Punto Norte.',
    ])
  })
})
