import { eq } from "drizzle-orm"

import { registerCustomer } from "../../auth/accounts"
import { openSession, sessionSubject } from "../../auth/sessions"
import * as s from "../../db/schema"
import { db, resetDb } from "../../testing/db"
import { deleteCustomer } from "../delete"
import { addAddress } from "../profile"

beforeEach(resetDb)

const register = (email: string) => registerCustomer(db(), { email, password: "una-clave-larga-1" }, "1.1.1.1")

it("borra la cuenta con sus datos, conserva los pedidos y no toca otras cuentas", async () => {
  const mine = await register("ana@test.com")
  const other = await register("beto@test.com")
  const address = { address_1: "Av. Corrientes 1000", city: "CABA" }
  await addAddress(db(), mine.id, address)
  await addAddress(db(), other.id, address)
  await db().insert(s.recipient).values({ id: "rec_1", customerId: mine.id, name: "Mamá" })
  await db().insert(s.cart).values({ id: "cart_1", customerId: mine.id, email: mine.email })
  await db()
    .insert(s.order)
    .values({
      id: "order_1",
      customerId: mine.id,
      email: mine.email,
      subtotal: 1,
      shippingTotal: 0,
      total: 1,
      shippingAddress: { first_name: "Ana", last_name: "", ...address, country_code: "ar" },
      delivery: {},
      pointId: "point_1",
    })
  const { token } = await openSession(db(), "customer", mine.id)

  await deleteCustomer(db(), mine.id)

  expect((await db().select().from(s.customer)).map((c) => c.id)).toEqual([other.id])
  expect((await db().select().from(s.customerAddress)).map((a) => a.customerId)).toEqual([other.id])
  expect(await db().select().from(s.recipient)).toEqual([])
  expect(await sessionSubject(db(), "customer", token)).toBeNull()
  expect((await db().select().from(s.cart))[0]).toMatchObject({ customerId: null, email: null })
  const [order] = await db().select().from(s.order).where(eq(s.order.id, "order_1"))
  expect(order).toMatchObject({ customerId: null, email: "ana@test.com" })
})
