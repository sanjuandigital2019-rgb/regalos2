import { count, inArray } from "drizzle-orm"
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core"

import { hashPassword, passwordProblem } from "../auth/password"
import * as s from "../db/schema"
import { newId } from "../ids"
import catalog from "./catalogo-muestra.json"
import { COMBOS, HOLIDAYS, XP_BY_HANDLE } from "./data"

// Sirve con postgres.js (scripts de build) y con node-postgres (la app y los tests)
type Db = PgDatabase<PgQueryResultHKT, typeof s>
type Log = (message: string) => void

type PointKey = "centro" | "norte" | "sur"

type ProductSeed = {
  title: string
  handle: string
  sku: string
  price: number
  category: string
  kind: "product" | "extra" | "card" | "box"
  tags: string[]
  description: string
  stock: Record<PointKey, number>
}

const POINTS: {
  key: PointKey
  name: string
  address: string
  lat: number
  lng: number
  hours: [number, number, string, string][]
}[] = [
  {
    key: "centro",
    name: "Punto Centro",
    address: "Av. Corrientes 1200, CABA",
    lat: -34.6037,
    lng: -58.3816,
    hours: [[1, 6, "09:00", "20:00"]],
  },
  {
    key: "norte",
    name: "Punto Norte",
    address: "Av. Cabildo 2000, CABA",
    lat: -34.5627,
    lng: -58.4563,
    hours: [[0, 6, "10:00", "21:00"]],
  },
  {
    key: "sur",
    name: "Punto Sur",
    address: "Av. Montes de Oca 800, CABA",
    lat: -34.6448,
    lng: -58.3796,
    hours: [[1, 5, "09:00", "18:00"]],
  },
]

const BOX_SIZES = [
  { code: "S", sku: "CAJA-S", name: "Chica", maxItems: 2, maxExtras: 2, sortOrder: 1 },
  { code: "M", sku: "CAJA-M", name: "Mediana", maxItems: 3, maxExtras: 3, sortOrder: 2 },
  { code: "L", sku: "CAJA-L", name: "Grande", maxItems: 5, maxExtras: 4, sortOrder: 3 },
]

const slug = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")

const isEmpty = async (
  db: Db,
  table: typeof s.deliveryRate | typeof s.deliveryWindow | typeof s.product | typeof s.staffUser
) => (await db.select({ n: count() }).from(table))[0].n === 0

/**
 * Datos iniciales. Se puede correr las veces que haga falta: cada parte se
 * carga solo si su tabla esta vacia (y los feriados, solo los que faltan).
 * - Siempre: tarifa de envio, franjas, feriados y el primer administrador
 *   (ADMIN_EMAIL y ADMIN_PASSWORD) si todavia no hay nadie en el equipo.
 * - Con sample: puntos aliados, catalogo con stock, cajas y combos de muestra.
 */
export async function seed(db: Db, opts: { sample: boolean; env?: Record<string, string | undefined>; log?: Log }) {
  const log = opts.log ?? (() => {})
  const env = opts.env ?? process.env

  if (await isEmpty(db, s.deliveryRate)) {
    const rateId = newId("drate")
    await db.insert(s.deliveryRate).values({
      id: rateId,
      name: "Tarifa CABA",
      baseAmount: 1500,
      perKmAmount: 400,
      splitSurchargeAmount: 1000,
      maxDistanceKm: 25,
      isActive: true,
    })
    await db.insert(s.deliveryRateSurcharge).values([
      { id: newId("drsur"), rateId, label: "Domingo", weekday: 0, factor: 1.3 },
      { id: newId("drsur"), rateId, label: "Noche", startsAt: "20:00", factor: 1.2 },
      { id: newId("drsur"), rateId, label: "Feriado", holidaysOnly: true, factor: 1.4 },
    ])
    log("Tarifa de envío creada.")
  }

  if (await isEmpty(db, s.deliveryWindow)) {
    await db.insert(s.deliveryWindow).values([
      { id: newId("dwin"), label: "Mañana (10 a 13 h)", startsAt: "10:00", endsAt: "13:00", sortOrder: 1 },
      { id: newId("dwin"), label: "Tarde (14 a 17 h)", startsAt: "14:00", endsAt: "17:00", sortOrder: 2 },
      { id: newId("dwin"), label: "Noche (18 a 21 h)", startsAt: "18:00", endsAt: "21:00", sortOrder: 3 },
    ])
    log("Franjas creadas.")
  }

  const loaded = new Set(
    (
      await db
        .select({ date: s.deliveryHoliday.date })
        .from(s.deliveryHoliday)
        .where(
          inArray(
            s.deliveryHoliday.date,
            HOLIDAYS.map((h) => h.date)
          )
        )
    ).map((h) => h.date)
  )
  const missing = HOLIDAYS.filter((h) => !loaded.has(h.date))
  if (missing.length) {
    await db.insert(s.deliveryHoliday).values(missing.map((h) => ({ id: newId("dhol"), ...h })))
    log(`Feriados: ${missing.length} nuevos.`)
  }

  await seedFirstAdmin(db, env, log)

  if (opts.sample && (await isEmpty(db, s.product))) {
    await seedSample(db, env, log)
  }
}

async function seedFirstAdmin(db: Db, env: Record<string, string | undefined>, log: Log) {
  const email = env.ADMIN_EMAIL?.trim().toLowerCase()
  const password = env.ADMIN_PASSWORD ?? ""
  if (!email || !password || !(await isEmpty(db, s.staffUser))) {
    return
  }
  const problem = passwordProblem(password)
  if (problem) {
    throw new Error(`ADMIN_PASSWORD: ${problem}`)
  }
  await db.insert(s.staffUser).values({
    id: newId("staff"),
    email,
    name: "Administración",
    passwordHash: await hashPassword(password),
    role: "admin",
  })
  log(`Primer administrador creado: ${email}. Ya podés borrar ADMIN_PASSWORD de las variables.`)
}

async function seedSample(db: Db, env: Record<string, string | undefined>, log: Log) {
  const products = catalog as ProductSeed[]
  const baseUrl = (env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:8000").replace(/\/$/, "")
  const image = (handle: string) => `${baseUrl}/productos/${handle}.svg`

  await db.transaction(async (tx) => {
    const pointIds = {} as Record<PointKey, string>
    for (const p of POINTS) {
      const id = newId("ppt")
      pointIds[p.key] = id
      await tx
        .insert(s.partnerPoint)
        .values({ id, name: p.name, address: p.address, latitude: p.lat, longitude: p.lng })
      await tx
        .insert(s.partnerPointOpeningHour)
        .values(
          p.hours.flatMap(([from, to, opensAt, closesAt]) =>
            Array.from({ length: to - from + 1 }, (_, i) => ({
              id: newId("ppoh"),
              pointId: id,
              weekday: from + i,
              opensAt,
              closesAt,
            }))
          )
        )
    }

    const categoryIds = new Map<string, string>()
    for (const [i, name] of Array.from(new Set(products.map((p) => p.category))).entries()) {
      const id = newId("pcat")
      categoryIds.set(name, id)
      await tx.insert(s.category).values({ id, name, handle: slug(name), sortOrder: i })
    }

    const variantBySku = new Map<string, string>()
    for (const p of products) {
      const productId = newId("prod")
      const variantId = newId("variant")
      variantBySku.set(p.sku, variantId)
      await tx.insert(s.product).values({
        id: productId,
        handle: p.handle,
        title: p.title,
        description: p.description,
        thumbnail: image(p.handle),
        status: "published",
        giftKind: p.kind,
        tags: p.tags,
        xp: XP_BY_HANDLE[p.handle] ?? null,
        options: [{ title: "Presentación", values: ["Única"] }],
      })
      await tx.insert(s.productImage).values({ id: newId("img"), productId, url: image(p.handle) })
      await tx.insert(s.productCategory).values({ productId, categoryId: categoryIds.get(p.category)! })
      await tx.insert(s.productVariant).values({
        id: variantId,
        productId,
        title: p.title,
        sku: p.sku,
        price: p.price,
        options: { Presentación: "Única" },
        manageInventory: p.kind !== "card",
      })
      if (p.kind !== "card") {
        await tx
          .insert(s.stockLevel)
          .values(POINTS.map((pt) => ({ pointId: pointIds[pt.key], variantId, quantity: p.stock[pt.key] ?? 0 })))
      }
    }

    for (const box of BOX_SIZES) {
      await tx.insert(s.giftBoxSize).values({
        id: newId("gbox"),
        code: box.code,
        name: box.name,
        maxItems: box.maxItems,
        maxExtras: box.maxExtras,
        sortOrder: box.sortOrder,
        variantId: variantBySku.get(box.sku) ?? null,
      })
    }

    const handles = new Set(products.map((p) => p.handle))
    const combos = COMBOS.filter((c) => c.items.every((h) => handles.has(h)))
    if (combos.length) {
      await tx.insert(s.giftCombo).values(combos.map((c) => ({ id: newId("gcmb"), ...c })))
    }
  })
  log(
    `Datos de muestra: ${POINTS.length} puntos, ${products.length} productos con stock, ${BOX_SIZES.length} cajas y combos.`
  )
}
