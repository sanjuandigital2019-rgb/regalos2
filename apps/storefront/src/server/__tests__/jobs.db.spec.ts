import { eq } from "drizzle-orm"
import { vi } from "vitest"

import * as s from "../db/schema"
import { newId } from "../ids"
import { activateScheduledJob, cleanupJob, remindersJob, thanksJob } from "../jobs"
import { seed } from "../seed/seed"
import { db, resetDb } from "../testing/db"

const sent: string[] = []

beforeEach(async () => {
  await resetDb()
  await seed(db(), { sample: true, env: {}, log: () => {} })
  sent.length = 0
  vi.stubEnv("RESEND_API_KEY", "re_prueba")
  vi.stubEnv("RESEND_FROM", "RegalarIA <hola@ejemplo.com>")
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init: RequestInit) => {
      sent.push(JSON.parse(String(init.body)).subject)
      return new Response(JSON.stringify({ id: "x" }), { status: 200 })
    })
  )
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

async function customerWithOrder(paidHoursAgo: number) {
  const customerId = newId("cus")
  await db().insert(s.customer).values({ id: customerId, email: "ana@ejemplo.com", firstName: "Ana" })
  const [point] = await db().select().from(s.partnerPoint).limit(1)
  const orderId = newId("order")
  await db()
    .insert(s.order)
    .values({
      id: orderId,
      customerId,
      email: "ana@ejemplo.com",
      status: "paid",
      subtotal: 1000,
      shippingTotal: 0,
      total: 1000,
      shippingAddress: { first_name: "Ana", last_name: "G", address_1: "Calle 1", city: "CABA" } as never,
      delivery: {},
      pointId: point.id,
      paidAt: new Date(Date.now() - paidHoursAgo * 3600_000),
    })
  return { customerId, orderId }
}

describe("tareas", () => {
  it("agradece una sola vez, a partir de las 24 horas", async () => {
    await customerWithOrder(2)
    expect((await thanksJob(db())).sent).toBe(0)
    await db()
      .update(s.order)
      .set({ paidAt: new Date(Date.now() - 25 * 3600_000) })
    expect((await thanksJob(db())).sent).toBe(1)
    expect((await thanksJob(db())).sent).toBe(0)
    expect(sent).toHaveLength(1)
  })

  it("recuerda una fecha que se acerca una vez por año", async () => {
    const { customerId } = await customerWithOrder(1)
    const recipientId = newId("rcp")
    await db().insert(s.recipient).values({ id: recipientId, customerId, name: "Mamá" })
    await db()
      .insert(s.importantDate)
      .values({
        id: newId("idate"),
        recipientId,
        kind: "birthday",
        label: "Cumpleaños",
        month: 12,
        day: 20,
        remindDaysBefore: 7,
      })
    expect((await remindersJob(db(), "2026-12-10")).sent).toBe(0)
    expect((await remindersJob(db(), "2026-12-14")).sent).toBe(1)
    expect((await remindersJob(db(), "2026-12-15")).sent).toBe(0)
  })

  it("pasa a la cola las entregas programadas para hoy y limpia sin romper nada", async () => {
    const { orderId } = await customerWithOrder(1)
    const [point] = await db().select().from(s.partnerPoint).limit(1)
    const id = newId("dlv")
    await db()
      .insert(s.delivery)
      .values({
        id,
        orderId,
        items: { lines: [] },
        status: "scheduled",
        pointId: point.id,
        pickupName: point.name,
        scheduledDate: "2026-12-13",
        windowStartsAt: "10:00",
        windowEndsAt: "13:00",
        recipientName: "Ana",
        address: {},
        latitude: 0,
        longitude: 0,
        estimatedCost: 0,
      } as never)
    expect((await activateScheduledJob(db(), "2026-12-12")).moved).toBe(0)
    expect((await activateScheduledJob(db(), "2026-12-13")).moved).toBe(1)
    const [d] = await db().select().from(s.delivery).where(eq(s.delivery.id, id))
    expect(d.status).toBe("received")
    expect((await cleanupJob(db())).ok).toBe(true)
  })
})
