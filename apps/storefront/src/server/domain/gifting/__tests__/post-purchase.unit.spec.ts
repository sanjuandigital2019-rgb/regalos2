import { renderOrderDelivered, renderOrderThanks } from "../../email/templates"
import { isDueForThanks, orderFullyDelivered } from "../post-purchase"

const HOUR = 60 * 60 * 1000
const NOW = Date.parse("2026-11-15T12:00:00Z")
const placed = (hoursAgo: number, extra = {}) => ({
  id: "order_1",
  email: "ana@mail.com",
  status: "pending",
  created_at: new Date(NOW - hoursAgo * HOUR).toISOString(),
  metadata: null,
  ...extra,
})

describe("agradecimiento a las 24 horas", () => {
  it("espera a que pasen 24 horas", () => {
    expect(isDueForThanks(placed(23), NOW)).toBe(false)
    expect(isDueForThanks(placed(24), NOW)).toBe(true)
    expect(isDueForThanks(placed(60), NOW)).toBe(true)
  })

  it("no manda uno viejo si pasó más de una semana", () => {
    expect(isDueForThanks(placed(24 * 7 + 1), NOW)).toBe(false)
  })

  it("no lo repite ni lo manda sin email o a un pedido cancelado", () => {
    expect(isDueForThanks(placed(30, { metadata: { thanks_sent_at: "2026-11-14" } }), NOW)).toBe(false)
    expect(isDueForThanks(placed(30, { email: null }), NOW)).toBe(false)
    expect(isDueForThanks(placed(30, { status: "canceled" }), NOW)).toBe(false)
  })
})

describe("aviso de que el regalo llegó", () => {
  it("espera a que lleguen todas las entregas del pedido", () => {
    expect(orderFullyDelivered([{ status: "delivered" }])).toBe(true)
    expect(orderFullyDelivered([{ status: "delivered" }, { status: "shipped" }])).toBe(false)
  })

  it("ignora las canceladas y no avisa si no hay ninguna entregada", () => {
    expect(orderFullyDelivered([{ status: "delivered" }, { status: "cancelled" }])).toBe(true)
    expect(orderFullyDelivered([{ status: "cancelled" }])).toBe(false)
    expect(orderFullyDelivered([])).toBe(false)
  })
})

describe("emails de después de la compra", () => {
  it("avisa que el regalo llegó, con el nombre de quien lo recibió", () => {
    const email = renderOrderDelivered({ display_id: 12, customer_name: "Ana", recipient_name: "Mamá" })
    expect(email.subject).toBe("Tu regalo llegó (pedido #12)")
    expect(email.html).toContain("Tu regalo para Mamá ya llegó")
    expect(email.text).toContain("#12")
  })

  it("el agradecimiento trae la bienvenida solo en la primera compra", () => {
    const first = renderOrderThanks({ display_id: 3, customer_name: "Ana", welcome: true })
    const next = renderOrderThanks({ display_id: 4, customer_name: "Ana", welcome: false })
    expect(first.html).toContain("Bienvenido a RegalarIA")
    expect(first.subject).toContain("bienvenido")
    expect(next.html).not.toContain("Bienvenido a RegalarIA")
    expect(next.subject).toBe("Gracias por tu compra")
  })

  it("escapa lo que escribió el cliente", () => {
    const email = renderOrderDelivered({
      display_id: 1,
      customer_name: "<script>x</script>",
      recipient_name: "<b>Eli</b>",
    })
    expect(email.html).not.toContain("<script>")
    expect(email.html).not.toContain("<b>Eli</b>")
    expect(email.html).toContain("&lt;b&gt;Eli&lt;/b&gt;")
  })
})
