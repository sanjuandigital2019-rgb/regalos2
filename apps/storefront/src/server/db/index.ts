import "server-only"

import { attachDatabasePool } from "@vercel/functions"
import { drizzle } from "drizzle-orm/node-postgres"
import { Pool } from "pg"

import * as schema from "./schema"

/**
 * Conexion a Postgres (Supabase en produccion) con node-postgres.
 *
 * En Vercel las funciones se congelan entre pedidos. attachDatabasePool
 * mantiene viva la funcion hasta cerrar las conexiones ociosas, asi ninguna
 * queda a medio usar en el pooler de Supabase. node-postgres no usa
 * sentencias preparadas con nombre, que el pooler en modo transaccion no admite.
 */
function connect() {
  const url = process.env.DATABASE_URL
  if (!url) {
    throw new Error("Falta DATABASE_URL.")
  }
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url)
  const pool = new Pool({
    connectionString: url,
    max: Number(process.env.DATABASE_POOL_MAX) || (process.env.VERCEL ? 5 : 10),
    // El certificado del pooler de Supabase no esta en el almacen de Node
    ssl: local ? false : { rejectUnauthorized: false },
    idleTimeoutMillis: process.env.VERCEL ? 5_000 : 20_000,
    connectionTimeoutMillis: 10_000,
    // Ninguna consulta de la tienda deberia tardar tanto: mejor un error que un pedido colgado
    statement_timeout: 20_000,
    query_timeout: 25_000,
  })
  pool.on("error", (error) => console.error("Postgres:", error.message))
  if (process.env.VERCEL) {
    attachDatabasePool(pool)
  }
  return pool
}

type Db = ReturnType<typeof drizzle<typeof schema>>

const globalForDb = globalThis as unknown as { regalariaDb?: Db }

/** Cliente unico por proceso (en desarrollo sobrevive a la recarga en caliente). */
export function db(): Db {
  if (!globalForDb.regalariaDb) {
    globalForDb.regalariaDb = drizzle(connect(), { schema, casing: "snake_case" })
  }
  return globalForDb.regalariaDb
}

export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0]
export type DbOrTx = Db | Tx

export { schema }
