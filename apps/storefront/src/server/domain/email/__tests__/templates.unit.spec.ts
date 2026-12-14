import { renderOrderPlaced } from "../templates"

const data = {
  display_id: 12,
  currency_code: "ars",
  total: 18000,
  shipping_total: 3900,
  customer_name: "Ana",
  items: [
    { title: "Caja de regalo mediana", quantity: 1, unit_price: 2500 },
    { title: "Tarjeta con mensaje", quantity: 1, unit_price: 800, gift_message: "Gracias por todo!" },
    { title: "Chocolate Premium", quantity: 2, unit_price: 4500 },
  ],
  delivery: { address: "Av. Santa Fe 3200, Buenos Aires" },
}

describe("renderOrderPlaced", () => {
  it("arma asunto, detalle, mensaje de la tarjeta y total en pesos", () => {
    const email = renderOrderPlaced(data)
    expect(email.subject).toBe("Recibimos tu pedido #12")
    expect(email.html).toContain("Hola Ana")
    expect(email.html).toContain("Mensaje: “Gracias por todo!”")
    expect(email.html).toContain("× 2")
    expect(email.html).toMatch(/Total: \$\s?18\.000/)
    expect(email.html).toContain("Av. Santa Fe 3200, Buenos Aires")
    expect(email.text).toContain("Chocolate Premium × 2")
  })

  it("escapa el texto que escribe el cliente", () => {
    const email = renderOrderPlaced({
      ...data,
      customer_name: "<script>alert(1)</script>",
      items: [{ title: "Tarjeta", quantity: 1, unit_price: 1, gift_message: '"><img src=x onerror=alert(1)>' }],
    })
    expect(email.html).not.toContain("<script>")
    expect(email.html).not.toContain("<img")
    expect(email.html).toContain("&lt;script&gt;")
  })
})
