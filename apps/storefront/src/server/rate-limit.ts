import { lt, sql } from "drizzle-orm"

import type { DbOrTx } from "./db"
import { rateCounter } from "./db/schema"

/**
 * Cuenta un uso de `key` en una ventana fija de `windowSeconds` y dice si
 * todavia esta dentro del limite. El conteo es atomico en la base (un insert
 * con "on conflict do update"), asi que vale aunque haya varias funciones de
 * Vercel atendiendo a la vez.
 */
export async function hit(
  db: DbOrTx,
  key: string,
  limit: number,
  windowSeconds: number,
  now = new Date()
): Promise<boolean> {
  const windowStart = new Date(Math.floor(now.getTime() / (windowSeconds * 1000)) * windowSeconds * 1000)
  const [row] = await db
    .insert(rateCounter)
    .values({ key, windowStart, count: 1 })
    .onConflictDoUpdate({
      target: [rateCounter.key, rateCounter.windowStart],
      set: { count: sql`${rateCounter.count} + 1` },
    })
    .returning({ count: rateCounter.count })
  return row.count <= limit
}

/** Cuantos usos lleva `key` en la ventana actual, sin sumar uno. */
export async function used(db: DbOrTx, key: string, windowSeconds: number, now = new Date()): Promise<number> {
  const windowStart = new Date(Math.floor(now.getTime() / (windowSeconds * 1000)) * windowSeconds * 1000)
  const { rows } = await db.execute<{ count: number }>(
    sql`select count from ${rateCounter} where ${rateCounter.key} = ${key} and ${rateCounter.windowStart} = ${windowStart}`
  )
  return Number(rows[0]?.count ?? 0)
}

/** Borra contadores de mas de dos dias (lo llama un cron). */
export async function pruneCounters(db: DbOrTx, now = new Date()): Promise<void> {
  await db.delete(rateCounter).where(lt(rateCounter.windowStart, new Date(now.getTime() - 2 * 86_400_000)))
}
