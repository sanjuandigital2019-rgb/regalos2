import { and, eq, gt } from "drizzle-orm"

import { createOrderFromCart, confirmPayment } from "../../checkout/orders"
import { quoteCart, setCartAddress, setDeliveryChoice } from "../../checkout/cart-delivery"
import * as s from "../../db/schema"
import { addDays, localNow } from "../../domain/delivery-engine"
import { setGeocoderForTests } from "../../lib/geocode"
import { seed } from "../../seed/seed"
import { addLine, createCart } from "../../store/cart"
import { db, resetDb } from "../../testing/db"
import { changeDeliveryStatus } from "../deliveries"
import { cancelUnpaidOrder, refundOrder, updateStaff } from "../orders"
import { saveProduct } from "../catalog"
import { adjustStock, importStockCsv, setThreshold, transferStock } from "../stock"

beforeEach(async () => {
  await resetDb()
  await seed(db(), { sample: true, env: {}, log: () => {} })
  setGeocoderForTests(async () => ({
    latitude: -34.5635,
    longitude: -58.455,
    precise: true,
    formatted_address: "Av. Cabildo 2100, CABA",
  }))
})

afterAll(() => setGeocoderForTests(undefined))

async function north() {
  const [p] = await db().select().from(s.partnerPoint).where(eq(s.partnerPoint.name, "Punto Norte"))
  return p
}

async function stocked() {
  const point = await north()
  const [row] = await db()
    .select({ variantId: s.stockLevel.variantId, sku: s.productVariant.sku })
    .from(s.stockLevel)
    .innerJoin(s.productVariant, eq(s.productVariant.id, s.stockLevel.variantId))
    .innerJoin(s.product, eq(s.product.id, s.productVariant.productId))
    .where(
      and(
        eq(s.stockLevel.pointId, point.id),
        gt(s.stockLevel.quantity, 2),
        eq(s.product.giftKind, "product"),
        gt(s.productVariant.price, 10_000)
      )
    )
    .limit(1)
  return { ...row, pointId: point.id, pointName: point.name }
}

const level = async (pointId: string, variantId: string) =>
  (
    await db()
      .select()
      .from(s.stockLevel)
      .where(and(eq(s.stockLevel.pointId, pointId), eq(s.stockLevel.variantId, variantId)))
  )[0]

/** Pedido pagado con una unidad reservada; devuelve la entrega. */
async function paidOrder() {
  const v = await stocked()
  const cart = await createCart(db(), null)
  await addLine(db(), cart.id, v.variantId, 1)
  await setCartAddress(db(), cart.id, {
    email: "a@b.com",
    first_name: "Ana",
    last_name: "Gómez",
    address_1: "Av. Cabildo 2100",
    city: "CABA",
    phone: "1155555555",
  })
  await setDeliveryChoice(db(), cart.id, {
    delivery_date: addDays(localNow().date, 2),
    delivery_window: { starts_at: "14:00", ends_at: "17:00" },
  })
  await quoteCart(db(), cart.id)
  const order = await createOrderFromCart(db(), cart.id, null)
  await confirmPayment(db(), {
    id: "p1",
    status: "approved",
    transaction_amount: order.total,
    currency_id: "ARS",
    external_reference: order.orderId,
  })
  const [delivery] = await db().select().from(s.delivery).where(eq(s.delivery.orderId, order.orderId))
  return { v, order, delivery }
}

describe("entregas", () => {
  it("avanza de a un paso, pide mensajería y al salir descuenta lo reservado", async () => {
    const { v, delivery } = await paidOrder()
    const before = await level(v.pointId, v.variantId)
    await expect(changeDeliveryStatus(db(), delivery.id, { to: "shipped" }, null)).rejects.toThrow(/No se puede pasar/)
    for (const to of ["received", "preparing", "ready_for_pickup"] as const) {
      await changeDeliveryStatus(db(), delivery.id, { to }, null)
    }
    await expect(changeDeliveryStatus(db(), delivery.id, { to: "shipped" }, null)).rejects.toThrow(/mensajería/)
    await changeDeliveryStatus(db(), delivery.id, { to: "shipped", carrierName: "Moto Ya" }, null)

    const after = await level(v.pointId, v.variantId)
    expect(after.quantity).toBe(before.quantity - 1)
    expect(after.reserved).toBe(before.reserved - 1)
    const sales = await db().select().from(s.stockMovement).where(eq(s.stockMovement.kind, "sale"))
    expect(sales).toHaveLength(1)
    expect(await db().select().from(s.stockReservation)).toHaveLength(0)

    await changeDeliveryStatus(db(), delivery.id, { to: "delivered" }, null)
    const [order] = await db().select().from(s.order).where(eq(s.order.id, delivery.orderId))
    expect(order.deliveredEmailAt).not.toBeNull()
    const events = await db().select().from(s.deliveryEvent).where(eq(s.deliveryEvent.deliveryId, delivery.id))
    expect(events.length).toBeGreaterThanOrEqual(6)
  })

  it("un problema avisa en la campana y al cancelar se libera la reserva", async () => {
    const { v, delivery } = await paidOrder()
    const before = await level(v.pointId, v.variantId)
    await expect(changeDeliveryStatus(db(), delivery.id, { to: "problem" }, null)).rejects.toThrow(/problema/)
    await changeDeliveryStatus(db(), delivery.id, { to: "problem", problemReason: "No atienden" }, null)
    const alerts = await db().select().from(s.notification).where(eq(s.notification.audience, "all"))
    expect(alerts.some((n) => n.title.startsWith("Problema en el pedido"))).toBe(true)
    await expect(changeDeliveryStatus(db(), delivery.id, { to: "preparing" }, null)).rejects.toThrow()
    await changeDeliveryStatus(db(), delivery.id, { to: "cancelled" }, null)
    const after = await level(v.pointId, v.variantId)
    expect(after.reserved).toBe(before.reserved - 1)
    expect(after.quantity).toBe(before.quantity)
  })
})

describe("pedidos", () => {
  it("devolver todo cancela las entregas y libera el stock", async () => {
    const { v, order, delivery } = await paidOrder()
    const before = await level(v.pointId, v.variantId)
    await expect(refundOrder(db(), order.orderId, order.total + 1, null)).rejects.toThrow(/monto/)
    // El pago de prueba no sale a Mercado Pago
    await db().update(s.payment).set({ providerPaymentId: "prueba-1" }).where(eq(s.payment.orderId, order.orderId))
    expect(await refundOrder(db(), order.orderId, 100, null)).toBe(false)
    expect(await refundOrder(db(), order.orderId, order.total - 100, null)).toBe(true)
    const [o] = await db().select().from(s.order).where(eq(s.order.id, order.orderId))
    expect(o.status).toBe("refunded")
    expect(o.refundedTotal).toBe(order.total)
    const [d] = await db().select().from(s.delivery).where(eq(s.delivery.id, delivery.id))
    expect(d.status).toBe("cancelled")
    expect((await level(v.pointId, v.variantId)).reserved).toBe(before.reserved - 1)
  })

  it("solo cancela pedidos sin pagar", async () => {
    const { order } = await paidOrder()
    await expect(cancelUnpaidOrder(db(), order.orderId)).rejects.toThrow(/sin pagar/)
  })
})

describe("stock", () => {
  it("ajusta, transfiere y no deja bajar de lo reservado", async () => {
    const { v, order } = await paidOrder()
    const points = await db().select().from(s.partnerPoint)
    const other = points.find((p) => p.id !== v.pointId)!
    const before = await level(v.pointId, v.variantId)

    await adjustStock(
      db(),
      { pointId: v.pointId, kind: "entry", items: [{ variantId: v.variantId, mode: "add", quantity: 5 }] },
      null
    )
    expect((await level(v.pointId, v.variantId)).quantity).toBe(before.quantity + 5)

    await expect(
      adjustStock(
        db(),
        { pointId: v.pointId, kind: "adjustment", items: [{ variantId: v.variantId, mode: "set", quantity: 0 }] },
        null
      )
    ).rejects.toThrow(/reservad/)

    const available = before.quantity + 5 - before.reserved
    await expect(
      transferStock(
        db(),
        { fromPointId: v.pointId, toPointId: other.id, items: [{ variantId: v.variantId, quantity: available + 1 }] },
        null
      )
    ).rejects.toThrow(/disponible/)
    await transferStock(
      db(),
      { fromPointId: v.pointId, toPointId: other.id, items: [{ variantId: v.variantId, quantity: 2 }] },
      null
    )
    expect((await level(other.id, v.variantId))?.quantity).toBeGreaterThanOrEqual(2)
    expect(order.orderId).toBeTruthy()
  })

  it("avisa al quedar por debajo del mínimo y la planilla carga todo o nada", async () => {
    const { v } = await paidOrder()
    const current = await level(v.pointId, v.variantId)
    await setThreshold(db(), {
      variantId: v.variantId,
      pointId: null,
      min: current.quantity - current.reserved,
      target: 50,
    })
    await adjustStock(
      db(),
      { pointId: v.pointId, kind: "adjustment", items: [{ variantId: v.variantId, mode: "add", quantity: -1 }] },
      null
    )
    const low = await db().select().from(s.notification).where(eq(s.notification.title, "Stock bajo"))
    expect(low).toHaveLength(1)

    await expect(
      importStockCsv(db(), `sku,punto,cantidad\n${v.sku},${v.pointName},7\nNOEXISTE,${v.pointName},3`, null)
    ).rejects.toThrow(/NOEXISTE/)
    const rows = await importStockCsv(db(), `sku;punto;cantidad;modo\n${v.sku};${v.pointName};9;fijar`, null)
    expect(rows).toBe(1)
    expect((await level(v.pointId, v.variantId)).quantity).toBe(9)
  })
})

describe("equipo", () => {
  it("no deja quedarse sin administradores", async () => {
    const [admin] = await db().select().from(s.staffUser).where(eq(s.staffUser.role, "admin"))
    if (!admin) return
    await expect(updateStaff(db(), "otro", admin.id, { role: "guardian" })).rejects.toThrow(/administrador/)
  })
})

describe("datos 3D de un producto", () => {
  const input = {
    title: "Botella infantil",
    status: "published" as const,
    giftKind: "product" as const,
    tags: [],
    categoryIds: [],
    price: 12_000,
    manageInventory: true,
  }

  it("no guarda en silencio un nombre corto sin forma, ni una forma sin público", async () => {
    await expect(saveProduct(db(), null, { ...input, xp: { short: "botella", audience: ["ninos"] } })).rejects.toThrow(
      "elegí la «Forma»"
    )
    await expect(saveProduct(db(), null, { ...input, xp: { shape: "bottle", audience: [] } })).rejects.toThrow(
      "Para quién"
    )
  })

  it("guarda los datos completos, y sin datos el producto queda fuera del 3D", async () => {
    const id = await saveProduct(db(), null, { ...input, xp: { shape: "bottle", audience: ["ninos"] } })
    const read = async () => (await db().select().from(s.product).where(eq(s.product.id, id)))[0]
    expect((await read()).xp).toMatchObject({ shape: "bottle", audience: ["ninos"], short: "Botella infantil" })
    await saveProduct(db(), id, { ...input, xp: null })
    expect((await read()).xp).toBeNull()
  })
})
