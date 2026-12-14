import { and, eq, gt } from "drizzle-orm"

import * as s from "../../db/schema"
import { addDays, localNow } from "../../domain/delivery-engine"
import { setGeocoderForTests } from "../../lib/geocode"
import { seed } from "../../seed/seed"
import { addLine, createCart } from "../../store/cart"
import { db, resetDb } from "../../testing/db"
import { quoteCart, setCartAddress, setDeliveryChoice } from "../cart-delivery"
import { confirmPayment, createOrderFromCart, expireUnpaidOrders } from "../orders"

const ADDRESS = {
  email: "Comprador@Mail.com",
  first_name: "Lucía",
  last_name: "Pérez",
  address_1: "Av. Cabildo 2100",
  city: "CABA",
  phone: "11 5555-5555",
}

let geocodes = 0

beforeEach(async () => {
  await resetDb()
  await seed(db(), { sample: true, env: {}, log: () => {} })
  geocodes = 0
  setGeocoderForTests(async () => {
    geocodes++
    return { latitude: -34.5635, longitude: -58.455, precise: true, formatted_address: "Av. Cabildo 2100, CABA" }
  })
})

afterAll(() => setGeocoderForTests(undefined))

/** Una variante con stock en el Punto Norte (abre todos los dias). */
async function stockedVariant() {
  const [north] = await db().select().from(s.partnerPoint).where(eq(s.partnerPoint.name, "Punto Norte"))
  const [row] = await db()
    .select({ variantId: s.stockLevel.variantId, price: s.productVariant.price })
    .from(s.stockLevel)
    .innerJoin(s.productVariant, eq(s.productVariant.id, s.stockLevel.variantId))
    .innerJoin(s.product, eq(s.product.id, s.productVariant.productId))
    .where(
      and(
        eq(s.stockLevel.pointId, north.id),
        gt(s.stockLevel.quantity, 2),
        eq(s.product.giftKind, "product"),
        gt(s.productVariant.price, 10_000)
      )
    )
    .limit(1)
  return { ...row, pointId: north.id }
}

async function readyCart() {
  const v = await stockedVariant()
  const cart = await createCart(db(), null)
  await addLine(db(), cart.id, v.variantId, 1)
  await setCartAddress(db(), cart.id, ADDRESS)
  const date = addDays(localNow().date, 3)
  await setDeliveryChoice(db(), cart.id, {
    delivery_date: date,
    delivery_window: { starts_at: "14:00", ends_at: "17:00" },
  })
  const plan = await quoteCart(db(), cart.id)
  return { cart, v, plan, date }
}

async function level(pointId: string, variantId: string) {
  const [row] = await db()
    .select()
    .from(s.stockLevel)
    .where(and(eq(s.stockLevel.pointId, pointId), eq(s.stockLevel.variantId, variantId)))
  return row
}

const approved = (orderId: string, amount: number, id = "1001") => ({
  id,
  status: "approved",
  transaction_amount: amount,
  currency_id: "ARS",
  external_reference: orderId,
})

describe("checkout", () => {
  it("cotiza desde el local más cercano con stock y no vuelve a ubicar la misma dirección", async () => {
    const { cart, plan, v } = await readyCart()
    expect(plan.ok).toBe(true)
    if (!plan.ok) return
    expect(plan.point_id).toBe(v.pointId)
    expect(plan.quote.total).toBeGreaterThan(0)
    await quoteCart(db(), cart.id)
    expect(geocodes).toBe(1)
  })

  it("rechaza una dirección incompleta y un email inválido", async () => {
    const cart = await createCart(db(), null)
    await expect(setCartAddress(db(), cart.id, { ...ADDRESS, address_1: "" })).rejects.toThrow(/calle/)
    await expect(setCartAddress(db(), cart.id, { ...ADDRESS, email: "nada" })).rejects.toThrow(/email/)
  })

  it("crea el pedido, reserva el stock y al pagar arma la entrega una sola vez", async () => {
    const { cart, v, plan } = await readyCart()
    if (!plan.ok) throw new Error(plan.message)
    const before = await level(v.pointId, v.variantId)

    const order = await createOrderFromCart(db(), cart.id, null)
    expect(order.total).toBe(v.price + plan.quote.total)
    expect(order.email).toBe("comprador@mail.com")
    expect((await level(v.pointId, v.variantId)).reserved).toBe(before.reserved + 1)

    const first = await confirmPayment(db(), approved(order.orderId, order.total))
    expect(first.outcome).toBe("paid")
    const again = await confirmPayment(db(), approved(order.orderId, order.total))
    expect(again.outcome).toBe("already_paid")

    const deliveries = await db().select().from(s.delivery).where(eq(s.delivery.orderId, order.orderId))
    expect(deliveries).toHaveLength(1)
    expect(deliveries[0].status).toBe("scheduled")
    const [c] = await db().select().from(s.cart).where(eq(s.cart.id, cart.id))
    expect(c.completedAt).not.toBeNull()
  })

  it("no acepta un pago por menos del total", async () => {
    const { cart } = await readyCart()
    const order = await createOrderFromCart(db(), cart.id, null)
    const result = await confirmPayment(db(), approved(order.orderId, order.total - 100))
    expect(result.outcome).toBe("ignored")
    const [o] = await db().select().from(s.order).where(eq(s.order.id, order.orderId))
    expect(o.status).toBe("pending_payment")
  })

  it("reintentar el pago reemplaza el pedido anterior sin reservar dos veces", async () => {
    const { cart, v } = await readyCart()
    const before = await level(v.pointId, v.variantId)
    const first = await createOrderFromCart(db(), cart.id, null)
    const second = await createOrderFromCart(db(), cart.id, null)
    expect(second.orderId).not.toBe(first.orderId)
    expect((await level(v.pointId, v.variantId)).reserved).toBe(before.reserved + 1)

    // Si igual se paga el primero, se marca para devolver
    const late = await confirmPayment(db(), approved(first.orderId, first.total, "2002"))
    expect(late.outcome).toBe("refund_needed")
  })

  it("vence lo no pagado y libera el stock", async () => {
    const { cart, v } = await readyCart()
    const before = await level(v.pointId, v.variantId)
    const order = await createOrderFromCart(db(), cart.id, null)
    const expired = await expireUnpaidOrders(db(), new Date(Date.now() + 31 * 60_000))
    expect(expired).toEqual([order.orderId])
    expect((await level(v.pointId, v.variantId)).reserved).toBe(before.reserved)

    // Pagado tarde pero con stock: se recupera
    const late = await confirmPayment(db(), approved(order.orderId, order.total))
    expect(late.outcome).toBe("paid")
    expect((await level(v.pointId, v.variantId)).reserved).toBe(before.reserved + 1)
  })

  it("no deja pagar si el envío cambió desde que se cotizó", async () => {
    const { cart } = await readyCart()
    await db().update(s.deliveryRate).set({ baseAmount: 9000 })
    await expect(createOrderFromCart(db(), cart.id, null)).rejects.toThrow(/envío cambió/)
  })
})
