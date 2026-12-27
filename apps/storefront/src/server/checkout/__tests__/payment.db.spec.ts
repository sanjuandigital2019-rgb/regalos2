import { and, eq, gt } from "drizzle-orm"

import { refundOrder } from "../../admin/orders"
import * as s from "../../db/schema"
import { addDays, localNow } from "../../domain/delivery-engine"
import { signatureFor } from "../../domain/mercadopago/status"
import { mercadoPagoJob, paymentsJob } from "../../jobs"
import { setGeocoderForTests } from "../../lib/geocode"
import { seed } from "../../seed/seed"
import { addLine, createCart } from "../../store/cart"
import { db, resetDb } from "../../testing/db"
import { quoteCart, setCartAddress, setDeliveryChoice } from "../cart-delivery"
import { mercadoPago } from "../mercadopago"
import { linkAccount, linkedAccount, seal, startMpFlow, unlinkAccount, unseal } from "../mp-account"
import { expireUnpaidOrders } from "../orders"
import { confirmReturn, handleMpNotification, startPayment } from "../payment"

/** Mercado Pago de mentira: responde como la API y anota lo que le piden. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any
type Call = { method: string; url: URL; auth: string; key: string | null; body: Json }
let calls: Call[] = []
let payments: Record<string, Json> = {}
let searchable = true
let me: Json = {}
let tokens: Json = {}
let tokenStatus = 200

const fakeFetch = async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = new URL(String(input))
  const headers = new Headers(init.headers)
  const body = init.body ? JSON.parse(String(init.body)) : null
  calls.push({
    method: init.method ?? "GET",
    url,
    auth: headers.get("authorization") ?? "",
    key: headers.get("x-idempotency-key"),
    body,
  })
  const reply = (json: unknown, status = 200) => new Response(JSON.stringify(json), { status })
  if (url.pathname === "/oauth/token") return reply(tokens, tokenStatus)
  if (url.pathname === "/users/me") return reply(me)
  if (url.pathname === "/checkout/preferences") return reply({ id: "pref-1", init_point: "https://mp.test/pagar" })
  if (url.pathname === "/v1/payments/search") {
    const ref = url.searchParams.get("external_reference")
    return reply({ results: searchable ? Object.values(payments).filter((p) => p.external_reference === ref) : [] })
  }
  const refund = url.pathname.match(/^\/v1\/payments\/(\d+)\/refunds$/)
  if (refund) return reply({ id: 1, status: "approved" })
  const id = url.pathname.match(/^\/v1\/payments\/(\d+)$/)?.[1]
  return id && payments[id] ? reply(payments[id]) : reply({ message: "Payment not found" }, 404)
}

const VARS = {
  MERCADOPAGO_ACCESS_TOKEN: "APP_USR-fijo",
  MERCADOPAGO_WEBHOOK_SECRET: "",
  MERCADOPAGO_CLIENT_ID: "123",
  MERCADOPAGO_CLIENT_SECRET: "secreto-de-prueba",
  NEXT_PUBLIC_BASE_URL: "https://tienda.test",
  SESSION_SECRET: "clave-de-prueba-de-mas-de-32-caracteres",
}

beforeEach(async () => {
  for (const [k, v] of Object.entries(VARS)) vi.stubEnv(k, v)
  vi.stubGlobal("fetch", fakeFetch)
  vi.spyOn(console, "error").mockImplementation(() => {})
  calls = []
  payments = {}
  searchable = true
  tokenStatus = 200
  me = { id: 77, nickname: "REGALARIA", site_id: "MLA" }
  tokens = {
    access_token: "APP_USR-vinculada",
    refresh_token: "TG-1",
    expires_in: 15552000,
    user_id: 77,
    live_mode: true,
  }
  await resetDb()
  await seed(db(), { sample: true, env: {}, log: () => {} })
  setGeocoderForTests(async () => ({
    latitude: -34.5635,
    longitude: -58.455,
    precise: true,
    formatted_address: "Av. Cabildo 2100, CABA",
  }))
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})
afterAll(() => setGeocoderForTests(undefined))

async function readyCart() {
  const [v] = await db()
    .select({ id: s.productVariant.id })
    .from(s.stockLevel)
    .innerJoin(s.partnerPoint, eq(s.partnerPoint.id, s.stockLevel.pointId))
    .innerJoin(s.productVariant, eq(s.productVariant.id, s.stockLevel.variantId))
    .innerJoin(s.product, eq(s.product.id, s.productVariant.productId))
    .where(
      and(
        eq(s.partnerPoint.name, "Punto Norte"),
        gt(s.stockLevel.quantity, 2),
        eq(s.product.giftKind, "product"),
        gt(s.productVariant.price, 10_000)
      )
    )
    .limit(1)
  const cart = await createCart(db(), null)
  await addLine(db(), cart.id, v.id, 1)
  await setCartAddress(db(), cart.id, {
    email: "a@b.com",
    first_name: "Ana",
    last_name: "Gómez",
    address_1: "Av. Cabildo 2100",
    city: "CABA",
  })
  await setDeliveryChoice(db(), cart.id, {
    delivery_date: addDays(localNow().date, 3),
    delivery_window: { starts_at: "14:00", ends_at: "17:00" },
  })
  await quoteCart(db(), cart.id)
  return cart
}

const orderRow = async (id: string) => (await db().select().from(s.order).where(eq(s.order.id, id)))[0]
const notifications = async () => (await db().select().from(s.notification)).map((n) => n.title)

/** Va a pagar y devuelve el pedido con la URL de avisos que se le dio a Mercado Pago. */
async function checkout(cartId?: string) {
  const cart = cartId ?? (await readyCart()).id
  const { orderId, redirect } = await startPayment(db(), cart, null)
  const preference = calls.filter((c) => c.url.pathname === "/checkout/preferences").at(-1)!.body
  const notice = new URL(preference.notification_url)
  const row = await orderRow(orderId)
  const pay = (id: string, over: object = {}) => {
    payments[id] = {
      id: Number(id),
      status: "approved",
      transaction_amount: row.total,
      currency_id: "ARS",
      external_reference: orderId,
      ...over,
    }
  }
  const notify = (id: string) =>
    handleMpNotification(db(), {
      dataId: id,
      type: "payment",
      pedido: notice.searchParams.get("pedido"),
      firma: notice.searchParams.get("firma"),
    })
  return { cart, orderId, redirect, preference, notice, total: row.total, pay, notify }
}

describe("pago con Mercado Pago", () => {
  it("pide el total, solo medios inmediatos, y vence con el pedido", async () => {
    const { redirect, preference, orderId, total, notice } = await checkout()
    expect(redirect).toBe("https://mp.test/pagar")
    expect(preference.items[0]).toMatchObject({ unit_price: total, currency_id: "ARS", quantity: 1 })
    expect(preference.external_reference).toBe(orderId)
    expect(preference.binary_mode).toBe(true)
    expect(preference.payment_methods.excluded_payment_types).toEqual([{ id: "ticket" }, { id: "atm" }])
    expect(preference.expiration_date_to).toMatch(/-03:00$/)
    const expires = (await orderRow(orderId)).expiresAt!.getTime()
    expect(new Date(preference.expiration_date_to).getTime()).toBe(expires)
    expect(notice.origin + notice.pathname).toBe("https://tienda.test/api/webhooks/mercadopago")
  })

  it("el aviso confirma el pedido una sola vez aunque llegue repetido y a la vez", async () => {
    const c = await checkout()
    c.pay("500")
    const results = await Promise.all([c.notify("500"), c.notify("500"), c.notify("500")])
    expect(results.map((r) => r.status)).toEqual([200, 200, 200])
    expect((await orderRow(c.orderId)).status).toBe("paid")
    expect(await db().select().from(s.delivery).where(eq(s.delivery.orderId, c.orderId))).toHaveLength(1)
    expect(calls.some((x) => x.url.pathname.endsWith("/refunds"))).toBe(false)
  })

  it("rechaza avisos sin firma o con la firma de otro pedido; acepta la de la aplicación", async () => {
    const c = await checkout()
    c.pay("500")
    const base = { dataId: "500", type: "payment" }
    expect((await handleMpNotification(db(), base)).status).toBe(401)
    expect(
      (await handleMpNotification(db(), { ...base, pedido: "order_OTRO", firma: c.notice.searchParams.get("firma") }))
        .status
    ).toBe(401)
    expect((await orderRow(c.orderId)).status).toBe("pending_payment")

    vi.stubEnv("MERCADOPAGO_WEBHOOK_SECRET", "clave-app")
    const signature = signatureFor("clave-app", "500", "req-1", "1700000000000")
    expect((await handleMpNotification(db(), { ...base, signature, requestId: "req-1" })).status).toBe(200)
    expect((await orderRow(c.orderId)).status).toBe("paid")
  })

  it("al volver confirma por el número de pago aunque el buscador no lo muestre todavía", async () => {
    const c = await checkout()
    c.pay("500")
    searchable = false
    expect(await confirmReturn(db(), c.orderId, null)).toBeNull()
    expect((await confirmReturn(db(), c.orderId, "500"))?.outcome).toBe("paid")
  })

  it("al volver no sirve el número de pago de otro pedido", async () => {
    const c = await checkout()
    c.pay("500", { external_reference: "order_OTRO" })
    expect(await confirmReturn(db(), c.orderId, "500")).toBeNull()
    expect((await orderRow(c.orderId)).status).toBe("pending_payment")
  })

  it("si el cliente paga dos veces, devuelve el segundo pago", async () => {
    const c = await checkout()
    c.pay("500")
    await c.notify("500")
    c.pay("501")
    await c.notify("501")
    const refunds = calls.filter((x) => x.url.pathname.endsWith("/refunds"))
    expect(refunds.map((r) => r.url.pathname)).toEqual(["/v1/payments/501/refunds"])
    expect(refunds[0].body.amount).toBe(c.total)
    expect((await orderRow(c.orderId)).status).toBe("paid")
  })

  it("un pago por menos no confirma, y avisa una sola vez", async () => {
    const c = await checkout()
    c.pay("500", { transaction_amount: c.total - 500 })
    await c.notify("500")
    await c.notify("500")
    const order = await orderRow(c.orderId)
    expect(order.status).toBe("pending_payment")
    expect((await notifications()).filter((t) => t.startsWith("Pago incompleto"))).toHaveLength(1)
  })

  it("el control diario encuentra un pago cuyo aviso se perdió aunque el pedido haya vencido", async () => {
    const c = await checkout()
    c.pay("500")
    await expireUnpaidOrders(db(), new Date(Date.now() + 31 * 60_000))
    expect((await orderRow(c.orderId)).status).toBe("expired")
    expect((await paymentsJob(db())).synced).toBe(1)
    expect((await orderRow(c.orderId)).status).toBe("paid")
  })

  it("un pago devuelto por fuera del panel avisa una sola vez", async () => {
    const c = await checkout()
    c.pay("500")
    await c.notify("500")
    c.pay("500", { status: "refunded" })
    await c.notify("500")
    await c.notify("500")
    expect((await notifications()).filter((t) => t.startsWith("Pago devuelto"))).toHaveLength(1)
  })

  it("dos devoluciones parciales iguales son dos devoluciones distintas", async () => {
    const c = await checkout()
    c.pay("500")
    await c.notify("500")
    await refundOrder(db(), c.orderId, 1000, null)
    await refundOrder(db(), c.orderId, 1000, null)
    const keys = calls.filter((x) => x.url.pathname.endsWith("/refunds")).map((x) => x.key)
    expect(new Set(keys).size).toBe(2)
    expect((await orderRow(c.orderId)).refundedTotal).toBe(2000)
  })
})

describe("cuenta vinculada", () => {
  it("la guarda cifrada y cobra con ella; al desvincular vuelve al token fijo", async () => {
    const { url, flow } = startMpFlow("https://tienda.test/api/admin/mercadopago/callback")
    const auth = new URL(url)
    expect(auth.host).toBe("auth.mercadopago.com")
    expect(auth.searchParams.get("state")).toBe(flow.state)
    expect(url).not.toContain(flow.verifier)

    await linkAccount(db(), "TG-codigo", flow.verifier, "https://tienda.test/api/admin/mercadopago/callback")
    const exchange = calls.find((c) => c.url.pathname === "/oauth/token")!.body
    expect(exchange).toMatchObject({
      grant_type: "authorization_code",
      code: "TG-codigo",
      code_verifier: flow.verifier,
    })

    const [row] = await db().select().from(s.setting).where(eq(s.setting.key, "mercadopago_account"))
    expect(JSON.stringify(row.value)).not.toMatch(/APP_USR|TG-/)
    expect(await linkedAccount(db())).toMatchObject({ nickname: "REGALARIA", userId: "77", usable: true })

    await checkout()
    expect(calls.at(-1)!.auth).toBe("Bearer APP_USR-vinculada")

    await unlinkAccount(db())
    await (await mercadoPago(db()))!.searchPayments("x")
    expect(calls.at(-1)!.auth).toBe("Bearer APP_USR-fijo")
  })

  it("no acepta cuentas de prueba, de otro país ni un código rechazado", async () => {
    tokens.live_mode = false
    await expect(linkAccount(db(), "c", "v", "u")).rejects.toThrow(/prueba/)
    tokens.live_mode = true
    me.site_id = "MLB"
    await expect(linkAccount(db(), "c", "v", "u")).rejects.toThrow(/Argentina/)
    tokenStatus = 400
    await expect(linkAccount(db(), "c", "v", "u")).rejects.toThrow(/no confirmó/)
    expect(await linkedAccount(db())).toBeNull()
  })

  it("lo cifrado no se abre alterado ni con otra clave", () => {
    const sealed = seal({ access: "a", refresh: "r" })
    expect(unseal(sealed)).toEqual({ access: "a", refresh: "r" })
    expect(unseal(sealed.slice(0, -2) + (sealed.endsWith("AA") ? "BB" : "AA"))).toBeNull()
    expect(unseal(sealed, { SESSION_SECRET: "otra" })).toBeNull()
  })

  it("se renueva cuando le queda menos de un mes y avisa si no puede", async () => {
    await linkAccount(db(), "c", "v", "u")
    expect(await mercadoPagoJob(db())).toEqual({ account: "fresh" })

    tokens.expires_in = 86_400
    await linkAccount(db(), "c", "v", "u")
    tokens = { access_token: "APP_USR-nueva", refresh_token: "TG-2", expires_in: 15552000 }
    expect(await mercadoPagoJob(db())).toEqual({ account: "renewed" })
    expect(calls.at(-1)!.body).toMatchObject({ grant_type: "refresh_token", refresh_token: "TG-1" })
    await (await mercadoPago(db()))!.searchPayments("x")
    expect(calls.at(-1)!.auth).toBe("Bearer APP_USR-nueva")

    tokens = { access_token: "APP_USR-corta", refresh_token: "TG-3", expires_in: 86_400, live_mode: true, user_id: 77 }
    await linkAccount(db(), "c", "v", "u")
    tokenStatus = 400
    expect(await mercadoPagoJob(db())).toEqual({ account: "error" })
    expect(await notifications()).toContain("Volvé a vincular Mercado Pago")
  })
})
