import { signQuote } from "../../../lib/delivery-quote-token"
import { buildDeliveryFromOrder, OrderForDelivery } from "../from-order"

const order: OrderForDelivery = {
  id: "order_1",
  display_id: 7,
  currency_code: "ars",
  email: "ana@mail.com",
  metadata: { delivery_instructions: " Portero eléctrico 4B " },
  shipping_address: {
    first_name: "Ana",
    last_name: "Pérez",
    address_1: "Av. Santa Fe 3200",
    address_2: "4B",
    city: "Buenos Aires",
    province: "CABA",
    postal_code: "1425",
    phone: "1155555555",
  },
  shipping_methods: [{ amount: "3900" }],
  items: [
    { title: "Caja", product_title: "Caja de regalo mediana", quantity: 1, metadata: { gift_box_id: "gbx_1", gift_box_role: "box" } },
    { title: "Tarjeta", product_title: "Tarjeta con mensaje", quantity: 1, metadata: { gift_box_id: "gbx_1", gift_box_role: "card", gift_message: "Gracias!" } },
    { title: "Vela", quantity: null, detail: { quantity: "2" } },
  ],
}
const centro = { id: "sloc_1", name: "Punto Centro", address: "Av. Corrientes 1200" }

const signed = (coords: { latitude: number; longitude: number }) =>
  signQuote({
    cart_id: "cart_1",
    location_id: "sloc_1",
    amount: 4000,
    expires_at: 0,
    address_hash: "x",
    date: "2026-10-13",
    window: { starts_at: "10:00", ends_at: "13:00" },
    asap: false,
    ...coords,
  })

describe("buildDeliveryFromOrder", () => {
  it("arma la ficha con destino, contenido, instrucciones y costo estimado", () => {
    const d = buildDeliveryFromOrder(order, centro, "2026-10-13")
    expect(d).toMatchObject({
      order_id: "order_1",
      order_display_id: 7,
      status: "received",
      pickup_name: "Punto Centro",
      pickup_address: "Av. Corrientes 1200",
      scheduled_date: "2026-10-13",
      window_starts_at: "00:00",
      window_ends_at: "23:59",
      recipient_name: "Ana Pérez",
      recipient_phone: "1155555555",
      address: { address_1: "Av. Santa Fe 3200 4B", city: "Buenos Aires", postal_code: "1425" },
      special_instructions: "Portero eléctrico 4B",
      estimated_cost: 3900,
    })
    expect(d.items.lines).toEqual([
      { title: "Caja de regalo mediana", quantity: 1, role: "box", box_id: "gbx_1", message: null },
      { title: "Tarjeta con mensaje", quantity: 1, role: "card", box_id: "gbx_1", message: "Gracias!" },
      { title: "Vela", quantity: 2, role: "single", box_id: null, message: null },
    ])
  })

  it("un regalo para una fecha futura entra como Programado, con su franja", () => {
    const d = buildDeliveryFromOrder(
      { ...order, metadata: { delivery_date: "2026-11-02", delivery_window: { starts_at: "14:00", ends_at: "17:00" } } },
      centro,
      "2026-10-13"
    )
    expect(d).toMatchObject({ status: "scheduled", scheduled_date: "2026-11-02", window_starts_at: "14:00", window_ends_at: "17:00" })
    expect(d.special_instructions).toBeNull()
  })

  it("usa el email si no hay nombre", () => {
    expect(buildDeliveryFromOrder({ ...order, shipping_address: null }, centro, "2026-10-13").recipient_name).toBe("ana@mail.com")
  })

  it("guarda las coordenadas del destino y la distancia desde el punto", () => {
    const d = buildDeliveryFromOrder(
      { ...order, shipping_methods: [{ amount: 4000, data: { quote: signed({ latitude: -34.5889, longitude: -58.4108 }) } }] },
      { ...centro, latitude: -34.6037, longitude: -58.3816 },
      "2026-10-13",
      1.3
    )
    expect(d.latitude).toBe(-34.5889)
    expect(d.longitude).toBe(-58.4108)
    expect(d.distance_km).toBeGreaterThan(3)
    expect(d.distance_km).toBeLessThan(5)
  })

  it("sin coordenadas validas no inventa distancia", () => {
    const d = buildDeliveryFromOrder(
      { ...order, shipping_methods: [{ amount: 4000, data: { quote: signed({ latitude: 200, longitude: -58.4 }) } }] },
      { ...centro, latitude: -34.6, longitude: -58.38 },
      "2026-10-13"
    )
    expect([d.latitude, d.longitude, d.distance_km]).toEqual([null, null, null])
  })

  it("lo antes posible: usa el dia y la franja que cotizo el checkout", () => {
    const d = buildDeliveryFromOrder(
      { ...order, metadata: {}, shipping_methods: [{ amount: 4000, data: { quote: signed({ latitude: -34.6, longitude: -58.4 }) } }] },
      centro,
      "2026-10-12"
    )
    expect([d.status, d.scheduled_date, d.window_starts_at, d.window_ends_at]).toEqual([
      "scheduled",
      "2026-10-13",
      "10:00",
      "13:00",
    ])
  })

  it("no cree coordenadas sin firma (por ejemplo, puestas en la metadata)", () => {
    const d = buildDeliveryFromOrder(
      {
        ...order,
        metadata: { delivery_coordinates: { latitude: -34.6, longitude: -58.38 } },
        shipping_methods: [{ amount: 4000, data: { quote: "falsa.firma" } }],
      },
      { ...centro, latitude: -34.6, longitude: -58.38 },
      "2026-10-13"
    )
    expect(d.distance_km).toBeNull()
  })
})
