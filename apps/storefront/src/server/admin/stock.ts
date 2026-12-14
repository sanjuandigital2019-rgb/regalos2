import { and, desc, eq, inArray, sql } from "drizzle-orm"

import type { DbOrTx, Tx } from "../db"
import * as s from "../db/schema"
import {
  computeReplenishment,
  crossedBelowMinimum,
  type LevelSnapshot,
  parseStockCsv,
  planAdjustment,
  planTransfer,
  type QuantityMode,
  resolveThreshold,
  type StockChange,
  type StockMovementKind,
  type Threshold,
} from "../domain/stock"
import { AppError } from "../errors"
import { newId } from "../ids"

/** Variantes que controlan stock, con su producto, para elegir en el panel. */
export async function stockItems(db: DbOrTx) {
  return db
    .select({
      variantId: s.productVariant.id,
      sku: s.productVariant.sku,
      variantTitle: s.productVariant.title,
      productTitle: s.product.title,
      productStatus: s.product.status,
    })
    .from(s.productVariant)
    .innerJoin(s.product, eq(s.product.id, s.productVariant.productId))
    .where(eq(s.productVariant.manageInventory, true))
    .orderBy(s.product.title, s.productVariant.title)
}

export async function points(db: DbOrTx) {
  return db
    .select({ id: s.partnerPoint.id, name: s.partnerPoint.name, isActive: s.partnerPoint.isActive })
    .from(s.partnerPoint)
    .orderBy(s.partnerPoint.name)
}

async function snapshot(db: DbOrTx, variantIds?: string[]): Promise<LevelSnapshot[]> {
  const rows = await db
    .select()
    .from(s.stockLevel)
    .where(variantIds ? inArray(s.stockLevel.variantId, variantIds.length ? variantIds : ["-"]) : undefined)
  return rows.map((r) => ({
    inventory_item_id: r.variantId,
    location_id: r.pointId,
    stocked_quantity: r.quantity,
    reserved_quantity: r.reserved,
  }))
}

/** Stock por variante y punto, con lo reservado por pedidos sin despachar. */
export async function stockTable(db: DbOrTx) {
  const [items, pts, levels] = await Promise.all([stockItems(db), points(db), db.select().from(s.stockLevel)])
  return { items, points: pts, levels }
}

async function describer(db: DbOrTx) {
  const items = await stockItems(db)
  const names = new Map(items.map((i) => [i.variantId, i.sku ? `${i.productTitle} (${i.sku})` : i.productTitle]))
  return (id: string) => names.get(id) ?? id
}

/**
 * Aplica cambios de stock en una transaccion, con un movimiento por cambio.
 * Vuelve a validar contra la base bloqueada: si otro cambio se cruzo, corta.
 * Avisa en la campana lo que quedo por debajo del minimo.
 */
async function applyChanges(
  tx: Tx,
  changes: StockChange[],
  kind: (c: StockChange) => StockMovementKind,
  meta: { reference?: string | null; note?: string | null; actorId: string | null },
  describe: (id: string) => string
) {
  const thresholds = await loadThresholds(tx)
  const below: string[] = []
  for (const c of changes) {
    await tx
      .insert(s.stockLevel)
      .values({ pointId: c.location_id, variantId: c.inventory_item_id, quantity: 0, reserved: 0 })
      .onConflictDoNothing()
    const [before] = await tx
      .select()
      .from(s.stockLevel)
      .where(and(eq(s.stockLevel.pointId, c.location_id), eq(s.stockLevel.variantId, c.inventory_item_id)))
      .for("update")
    const after = before.quantity + c.delta
    if (after < 0 || after < before.reserved) {
      throw new AppError(
        AppError.Types.CONFLICT,
        `${describe(c.inventory_item_id)}: el stock cambió mientras tanto. Volvé a cargar y probá de nuevo.`
      )
    }
    await tx
      .update(s.stockLevel)
      .set({ quantity: after })
      .where(and(eq(s.stockLevel.pointId, c.location_id), eq(s.stockLevel.variantId, c.inventory_item_id)))
    await tx.insert(s.stockMovement).values({
      id: newId("smov"),
      variantId: c.inventory_item_id,
      pointId: c.location_id,
      kind: kind(c),
      quantityDelta: c.delta,
      quantityAfter: after,
      reference: meta.reference ?? null,
      note: meta.note?.slice(0, 300) ?? null,
      actorId: meta.actorId,
    })
    const t = resolveThreshold(thresholds, c.inventory_item_id, c.location_id)
    if (t && crossedBelowMinimum(before.quantity - before.reserved, after - before.reserved, t.min_quantity)) {
      below.push(describe(c.inventory_item_id))
    }
  }
  if (below.length) {
    await tx.insert(s.notification).values({
      id: newId("ntf"),
      title: "Stock bajo",
      body: `Quedaron por debajo del mínimo: ${below.slice(0, 10).join(", ")}${below.length > 10 ? "…" : ""}`,
      audience: "admin",
    })
  }
}

const fail = (errors: string[]) => {
  if (errors.length) throw new AppError(AppError.Types.INVALID_DATA, errors.slice(0, 8).join(" "))
}

export async function adjustStock(
  db: DbOrTx,
  input: {
    pointId: string
    items: { variantId: string; mode: QuantityMode; quantity: number }[]
    kind: "entry" | "adjustment"
    note?: string | null
  },
  actorId: string | null
) {
  if (!input.items.length) throw new AppError(AppError.Types.INVALID_DATA, "Elegí al menos un producto.")
  const describe = await describer(db)
  await db.transaction(async (tx) => {
    const levels = await snapshot(
      tx,
      input.items.map((i) => i.variantId)
    )
    const plan = planAdjustment(
      levels,
      input.items.map((i) => ({
        inventory_item_id: i.variantId,
        location_id: input.pointId,
        mode: i.mode,
        quantity: i.quantity,
      })),
      describe
    )
    fail(plan.errors)
    await applyChanges(tx, plan.changes, () => input.kind, { note: input.note, actorId }, describe)
  })
}

export async function transferStock(
  db: DbOrTx,
  input: {
    fromPointId: string
    toPointId: string
    items: { variantId: string; quantity: number }[]
    note?: string | null
  },
  actorId: string | null
) {
  if (!input.items.length) throw new AppError(AppError.Types.INVALID_DATA, "Elegí al menos un producto.")
  const describe = await describer(db)
  const reference = newId("trf")
  await db.transaction(async (tx) => {
    const levels = await snapshot(
      tx,
      input.items.map((i) => i.variantId)
    )
    const plan = planTransfer(
      levels,
      input.fromPointId,
      input.toPointId,
      input.items.map((i) => ({ inventory_item_id: i.variantId, quantity: i.quantity })),
      describe
    )
    fail(plan.errors)
    await applyChanges(
      tx,
      plan.changes,
      (c) => (c.delta < 0 ? "transfer_out" : "transfer_in"),
      { reference, note: input.note, actorId },
      describe
    )
  })
}

/** Carga una planilla CSV (sku, punto, cantidad, modo). Si alguna fila esta mal, no carga nada. */
export async function importStockCsv(db: DbOrTx, text: string, actorId: string | null) {
  if (text.length > 1_000_000)
    throw new AppError(AppError.Types.INVALID_DATA, "La planilla es muy grande (máximo 1 MB).")
  const parsed = parseStockCsv(text)
  const errors = parsed.errors.map((e) => `Fila ${e.line}: ${e.message}`)
  const [items, pts] = await Promise.all([stockItems(db), points(db)])
  const bySku = new Map(items.filter((i) => i.sku).map((i) => [i.sku!.toLowerCase(), i.variantId]))
  const byPoint = new Map(
    pts.flatMap((p) => [
      [p.name.toLowerCase(), p.id],
      [p.id.toLowerCase(), p.id],
    ])
  )
  const rows: { inventory_item_id: string; location_id: string; mode: QuantityMode; quantity: number }[] = []
  for (const r of parsed.rows) {
    const variantId = bySku.get(r.sku.toLowerCase())
    const pointId = byPoint.get(r.location.toLowerCase())
    if (!variantId) errors.push(`Fila ${r.line}: no hay un producto con el SKU "${r.sku}".`)
    if (!pointId) errors.push(`Fila ${r.line}: no hay un punto llamado "${r.location}".`)
    if (variantId && pointId)
      rows.push({ inventory_item_id: variantId, location_id: pointId, mode: r.mode, quantity: r.quantity })
  }
  fail(errors)
  if (!rows.length) throw new AppError(AppError.Types.INVALID_DATA, "La planilla no tiene filas.")
  const describe = await describer(db)
  const reference = newId("imp")
  await db.transaction(async (tx) => {
    const plan = planAdjustment(await snapshot(tx), rows, describe)
    fail(plan.errors)
    await applyChanges(tx, plan.changes, () => "import", { reference, actorId }, describe)
  })
  return rows.length
}

export async function listMovements(db: DbOrTx, filters: { pointId?: string; variantId?: string } = {}, limit = 200) {
  const where = [
    filters.pointId ? eq(s.stockMovement.pointId, filters.pointId) : undefined,
    filters.variantId ? eq(s.stockMovement.variantId, filters.variantId) : undefined,
  ].filter(Boolean)
  return db
    .select({
      movement: s.stockMovement,
      productTitle: s.product.title,
      sku: s.productVariant.sku,
      pointName: s.partnerPoint.name,
      actor: s.staffUser.name,
    })
    .from(s.stockMovement)
    .leftJoin(s.productVariant, eq(s.productVariant.id, s.stockMovement.variantId))
    .leftJoin(s.product, eq(s.product.id, s.productVariant.productId))
    .leftJoin(s.partnerPoint, eq(s.partnerPoint.id, s.stockMovement.pointId))
    .leftJoin(s.staffUser, eq(s.staffUser.id, s.stockMovement.actorId))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(s.stockMovement.createdAt))
    .limit(limit)
}

async function loadThresholds(db: DbOrTx): Promise<Threshold[]> {
  const rows = await db.select().from(s.stockThreshold)
  return rows.map((t) => ({
    inventory_item_id: t.variantId,
    location_id: t.pointId,
    min_quantity: t.minQuantity,
    target_quantity: t.targetQuantity,
  }))
}

export async function listThresholds(db: DbOrTx) {
  return db.select().from(s.stockThreshold)
}

/** Minimo y objetivo de un producto (en un punto, o general si pointId es null). min 0 lo borra. */
export async function setThreshold(
  db: DbOrTx,
  input: { variantId: string; pointId: string | null; min: number; target: number }
) {
  if (
    !Number.isInteger(input.min) ||
    !Number.isInteger(input.target) ||
    input.min < 0 ||
    input.target < 0 ||
    input.min > 100_000 ||
    input.target > 100_000
  ) {
    throw new AppError(
      AppError.Types.INVALID_DATA,
      "El mínimo y el objetivo tienen que ser números enteros, cero o más."
    )
  }
  if (input.target && input.target < input.min) {
    throw new AppError(AppError.Types.INVALID_DATA, "El objetivo no puede ser menor que el mínimo.")
  }
  const match = and(
    eq(s.stockThreshold.variantId, input.variantId),
    input.pointId ? eq(s.stockThreshold.pointId, input.pointId) : sql`${s.stockThreshold.pointId} is null`
  )
  await db.transaction(async (tx) => {
    await tx.delete(s.stockThreshold).where(match)
    if (input.min > 0) {
      await tx.insert(s.stockThreshold).values({
        id: newId("sthr"),
        variantId: input.variantId,
        pointId: input.pointId,
        minQuantity: input.min,
        targetQuantity: Math.max(input.target, input.min),
      })
    }
  })
}

/** Lo que hay que reponer en cada punto activo. */
export async function replenishment(db: DbOrTx) {
  const [levels, thresholds, pts] = await Promise.all([snapshot(db), loadThresholds(db), points(db)])
  return computeReplenishment(
    levels,
    thresholds,
    pts.filter((p) => p.isActive).map((p) => p.id)
  )
}
