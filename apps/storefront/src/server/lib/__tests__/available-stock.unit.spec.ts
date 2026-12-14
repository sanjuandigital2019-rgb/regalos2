import { productInStock } from "../available-stock"

const level = (stocked: number, reserved = 0) => ({ stocked_quantity: stocked, reserved_quantity: reserved })
const item = (levels: ReturnType<typeof level>[], required = 1) => ({
  required_quantity: required,
  inventory: { location_levels: levels },
})

describe("stock para el filtro del catalogo", () => {
  it("sin variantes no hay stock", () => {
    expect(productInStock([])).toBe(false)
    expect(productInStock(null)).toBe(false)
  })

  it("tiene stock si quedan unidades libres en algun punto", () => {
    expect(productInStock([{ manage_inventory: true, inventory_items: [item([level(0), level(2)])] }])).toBe(true)
  })

  it("las reservas descuentan stock", () => {
    expect(productInStock([{ manage_inventory: true, inventory_items: [item([level(3, 3)])] }])).toBe(false)
  })

  it("si hacen falta varias unidades por venta, tienen que alcanzar", () => {
    expect(productInStock([{ manage_inventory: true, inventory_items: [item([level(1)], 2)] }])).toBe(false)
    expect(productInStock([{ manage_inventory: true, inventory_items: [item([level(2)], 2)] }])).toBe(true)
  })

  it("con varios items de inventario, falta stock si falta uno", () => {
    expect(
      productInStock([{ manage_inventory: true, inventory_items: [item([level(5)]), item([level(0)])] }])
    ).toBe(false)
  })

  it("sin manejo de inventario o con pedidos sin stock, siempre se puede comprar", () => {
    expect(productInStock([{ manage_inventory: false }])).toBe(true)
    expect(productInStock([{ manage_inventory: true, allow_backorder: true, inventory_items: [] }])).toBe(true)
  })

  it("alcanza con una variante con stock", () => {
    expect(
      productInStock([
        { manage_inventory: true, inventory_items: [item([level(0)])] },
        { manage_inventory: true, inventory_items: [item([level(1)])] },
      ])
    ).toBe(true)
  })
})
