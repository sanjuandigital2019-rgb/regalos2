import { giftCodeSecret, giftCodeForOrder, giftUrl, orderIdFromGiftCode } from "../gift-code"
import { buildGiftView } from "../gift-view"

const ORDER = "order_01JABCDEFGHJKMNPQRSTVWXYZ0"

describe("codigo del QR del regalo", () => {
  it("vuelve al pedido original", () => {
    const code = giftCodeForOrder(ORDER, "secreto")
    expect(code.startsWith("01JABCDEFGHJKMNPQRSTVWXYZ0-")).toBe(true)
    expect(orderIdFromGiftCode(code, "secreto")).toBe(ORDER)
  })

  it("es siempre el mismo para el mismo pedido", () => {
    expect(giftCodeForOrder(ORDER, "secreto")).toBe(giftCodeForOrder(ORDER, "secreto"))
  })

  it("rechaza un codigo firmado con otro secreto", () => {
    expect(orderIdFromGiftCode(giftCodeForOrder(ORDER, "otro"), "secreto")).toBeNull()
  })

  it("rechaza un codigo alterado o de otro pedido", () => {
    const code = giftCodeForOrder(ORDER, "secreto")
    const otherOrder = code.replace("01JABC", "01JXYZ")
    expect(orderIdFromGiftCode(otherOrder, "secreto")).toBeNull()
    expect(orderIdFromGiftCode(`${code}x`, "secreto")).toBeNull()
    expect(orderIdFromGiftCode(code.slice(0, -1), "secreto")).toBeNull()
  })

  it("rechaza basura", () => {
    for (const bad of ["", "-", "abc", "abc-", "-abc", "../etc-passwd1234567", "a b-c d"]) {
      expect(orderIdFromGiftCode(bad, "secreto")).toBeNull()
    }
  })

  it("arma la direccion publica", () => {
    expect(giftUrl("abc-123", "https://tienda.com/")).toBe("https://tienda.com/ar/regalo/abc-123")
    expect(giftUrl("abc-123", undefined)).toBe("http://localhost:8000/ar/regalo/abc-123")
  })
})

describe("lo que ve quien recibe el regalo", () => {
  it("muestra la dedicatoria y el contenido sin precios", () => {
    const view = buildGiftView({
      id: ORDER,
      items: [
        { title: "Caja mediana", quantity: 1, metadata: { gift_box_role: "box" } },
        {
          title: "Chocolate Premium",
          quantity: 2,
          thumbnail: "/c.svg",
          product_handle: "chocolate",
          metadata: { gift_box_role: "product" },
        },
        {
          title: "Tarjeta con mensaje",
          quantity: 1,
          metadata: { gift_box_role: "card", gift_message: "  Feliz cumple, mamá  " },
        },
      ],
    })
    expect(view.message).toBe("Feliz cumple, mamá")
    expect(view.box).toEqual({ title: "Caja mediana" })
    expect(view.items).toEqual([{ title: "Chocolate Premium", quantity: 2, thumbnail: "/c.svg", handle: "chocolate" }])
    expect(JSON.stringify(view)).not.toMatch(/price|amount|total/)
  })

  it("un pedido sin mensaje ni caja igual se muestra", () => {
    const view = buildGiftView({ id: ORDER, items: [{ title: "Vela", quantity: 1 }] })
    expect(view.message).toBeNull()
    expect(view.box).toBeNull()
    expect(view.items).toHaveLength(1)
  })
})

describe("giftCodeSecret", () => {
  it("usa GIFT_CODE_SECRET y no la clave de las sesiones", () => {
    expect(giftCodeSecret({ GIFT_CODE_SECRET: "propia", SESSION_SECRET: "otra" })).toBe("propia")
  })

  it("en produccion no arranca sin su clave", () => {
    expect(() => giftCodeSecret({ NODE_ENV: "production", SESSION_SECRET: "otra" })).toThrow(/GIFT_CODE_SECRET/)
  })

  it("en desarrollo usa una clave fija que no es la de las sesiones", () => {
    expect(giftCodeSecret({ NODE_ENV: "development", SESSION_SECRET: "otra" })).not.toBe("otra")
  })
})
