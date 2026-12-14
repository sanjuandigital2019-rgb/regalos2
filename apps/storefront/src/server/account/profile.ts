import { and, asc, eq, inArray } from "drizzle-orm"

import type { HttpTypes } from "../../lib/store-types"
import type { DbOrTx } from "../db"
import * as s from "../db/schema"
import { AppError } from "../errors"
import { newId } from "../ids"

type CustomerRow = typeof s.customer.$inferSelect

const clip = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "")

/** El cliente como lo ve la tienda, con sus direcciones guardadas. */
export async function customerView(db: DbOrTx, c: CustomerRow): Promise<HttpTypes.StoreCustomer> {
  const addresses = await db
    .select()
    .from(s.customerAddress)
    .where(eq(s.customerAddress.customerId, c.id))
    .orderBy(asc(s.customerAddress.createdAt))
  return {
    id: c.id,
    email: c.email,
    first_name: c.firstName,
    last_name: c.lastName,
    phone: c.phone,
    has_password: !!c.passwordHash,
    addresses: addresses.map((a) => ({
      id: a.id,
      first_name: a.firstName,
      last_name: a.lastName,
      address_1: a.address1,
      address_2: a.address2,
      city: a.city,
      province: a.province,
      postal_code: a.postalCode,
      phone: a.phone,
      country_code: "ar",
      is_default_shipping: a.isDefault,
      is_default_billing: a.isDefault,
    })),
  } as HttpTypes.StoreCustomer
}

/** Cambia nombre, apellido y telefono (el email no se cambia: es la cuenta). */
export async function updateProfile(db: DbOrTx, customerId: string, input: Record<string, unknown>) {
  const patch: Partial<CustomerRow> = {}
  if ("first_name" in input) patch.firstName = clip(input.first_name, 80)
  if ("last_name" in input) patch.lastName = clip(input.last_name, 80)
  if ("phone" in input) {
    const phone = clip(input.phone, 30)
    if (phone && !/^[0-9+()\-\s]{6,30}$/.test(phone)) {
      throw new AppError(AppError.Types.INVALID_DATA, "Revisá el teléfono.")
    }
    patch.phone = phone || null
  }
  if (!Object.keys(patch).length) return
  await db.update(s.customer).set(patch).where(eq(s.customer.id, customerId))
}

const MAX_ADDRESSES = 20

function readAddress(input: Record<string, unknown>) {
  const a = {
    firstName: clip(input.first_name, 80),
    lastName: clip(input.last_name, 80),
    address1: clip(input.address_1, 200),
    address2: clip(input.address_2, 120) || null,
    city: clip(input.city, 80),
    province: clip(input.province, 80) || null,
    postalCode: clip(input.postal_code, 12) || null,
    phone: clip(input.phone, 30) || null,
  }
  if (!a.address1 || !a.city) {
    throw new AppError(AppError.Types.INVALID_DATA, "Completá la calle, la altura y la localidad.")
  }
  return a
}

export async function addAddress(db: DbOrTx, customerId: string, input: Record<string, unknown>) {
  const a = readAddress(input)
  const existing = await db
    .select({ id: s.customerAddress.id })
    .from(s.customerAddress)
    .where(eq(s.customerAddress.customerId, customerId))
  if (existing.length >= MAX_ADDRESSES) {
    throw new AppError(AppError.Types.INVALID_DATA, "Ya tenés muchas direcciones guardadas. Borrá alguna.")
  }
  await db.insert(s.customerAddress).values({ id: newId("addr"), customerId, ...a, isDefault: existing.length === 0 })
}

export async function updateAddress(db: DbOrTx, customerId: string, addressId: string, input: Record<string, unknown>) {
  const a = readAddress(input)
  const updated = await db
    .update(s.customerAddress)
    .set(a)
    .where(and(eq(s.customerAddress.id, addressId), eq(s.customerAddress.customerId, customerId)))
    .returning({ id: s.customerAddress.id })
  if (!updated.length) throw new AppError(AppError.Types.NOT_FOUND, "No encontramos esa dirección.")
}

export async function deleteAddress(db: DbOrTx, customerId: string, addressId: string) {
  await db
    .delete(s.customerAddress)
    .where(and(eq(s.customerAddress.id, addressId), eq(s.customerAddress.customerId, customerId)))
}

// ---------------------------------------------------------------- personas y fechas

export type RecipientView = {
  id: string
  name: string
  relationship: string | null
  age_range: string | null
  interests: string[]
  important_dates: {
    id: string
    kind: "birthday" | "anniversary" | "other"
    label: string
    month: number
    day: number
    remind_days_before: number
  }[]
}

export type RecipientInput = {
  name: string
  relationship: string | null
  age_range: string | null
  interests: string[]
  dates: {
    id?: string
    kind: "birthday" | "anniversary" | "other"
    label: string
    month: number
    day: number
    remind_days_before: number
  }[]
}

const MAX_RECIPIENTS = 100

export async function listRecipients(db: DbOrTx, customerId: string): Promise<RecipientView[]> {
  const people = await db
    .select()
    .from(s.recipient)
    .where(eq(s.recipient.customerId, customerId))
    .orderBy(asc(s.recipient.name))
  const dates = people.length
    ? await db
        .select()
        .from(s.importantDate)
        .where(
          inArray(
            s.importantDate.recipientId,
            people.map((p) => p.id)
          )
        )
    : []
  return people.map((p) => ({
    id: p.id,
    name: p.name,
    relationship: p.relationship,
    age_range: p.ageRange,
    interests: p.interests,
    important_dates: dates
      .filter((d) => d.recipientId === p.id)
      .map((d) => ({
        id: d.id,
        kind: d.kind,
        label: d.label,
        month: d.month,
        day: d.day,
        remind_days_before: d.remindDaysBefore,
      })),
  }))
}

function cleanRecipient(input: RecipientInput) {
  const name = clip(input.name, 80)
  if (!name) throw new AppError(AppError.Types.INVALID_DATA, "Escribí el nombre de la persona.")
  return {
    name,
    relationship: clip(input.relationship, 60) || null,
    ageRange: clip(input.age_range, 30) || null,
    interests: (input.interests ?? [])
      .slice(0, 20)
      .map((i) => clip(i, 60))
      .filter(Boolean),
  }
}

const cleanDates = (dates: RecipientInput["dates"]) =>
  dates.slice(0, 10).map((d) => ({
    kind: d.kind,
    label: clip(d.label, 60) || "Fecha especial",
    month: d.month,
    day: d.day,
    remindDaysBefore: [3, 7, 14].includes(d.remind_days_before) ? d.remind_days_before : 7,
  }))

export async function createRecipient(db: DbOrTx, customerId: string, input: RecipientInput) {
  const data = cleanRecipient(input)
  const count = await db.select({ id: s.recipient.id }).from(s.recipient).where(eq(s.recipient.customerId, customerId))
  if (count.length >= MAX_RECIPIENTS)
    throw new AppError(AppError.Types.INVALID_DATA, "Ya tenés muchas personas guardadas.")
  await db.transaction(async (tx) => {
    const id = newId("rcp")
    await tx.insert(s.recipient).values({ id, customerId, ...data })
    const dates = cleanDates(input.dates)
    if (dates.length)
      await tx.insert(s.importantDate).values(dates.map((d) => ({ id: newId("idate"), recipientId: id, ...d })))
  })
}

/** Cambia una persona y reemplaza sus fechas (las que conservan id siguen recordando el ultimo aviso). */
export async function updateRecipient(db: DbOrTx, customerId: string, recipientId: string, input: RecipientInput) {
  const data = cleanRecipient(input)
  await db.transaction(async (tx) => {
    const updated = await tx
      .update(s.recipient)
      .set(data)
      .where(and(eq(s.recipient.id, recipientId), eq(s.recipient.customerId, customerId)))
      .returning({ id: s.recipient.id })
    if (!updated.length) throw new AppError(AppError.Types.NOT_FOUND, "No encontramos a esa persona.")
    const current = await tx.select().from(s.importantDate).where(eq(s.importantDate.recipientId, recipientId))
    const keep = new Set(input.dates.map((d) => d.id).filter(Boolean))
    const removed = current.filter((d) => !keep.has(d.id)).map((d) => d.id)
    if (removed.length) await tx.delete(s.importantDate).where(inArray(s.importantDate.id, removed))
    const cleaned = cleanDates(input.dates)
    for (let i = 0; i < cleaned.length; i++) {
      const id = input.dates[i].id
      if (id && current.some((d) => d.id === id)) {
        await tx.update(s.importantDate).set(cleaned[i]).where(eq(s.importantDate.id, id))
      } else {
        await tx.insert(s.importantDate).values({ id: newId("idate"), recipientId, ...cleaned[i] })
      }
    }
  })
}

export async function deleteRecipient(db: DbOrTx, customerId: string, recipientId: string) {
  await db.delete(s.recipient).where(and(eq(s.recipient.id, recipientId), eq(s.recipient.customerId, customerId)))
}
