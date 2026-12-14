import "server-only"

import { drizzle } from "drizzle-orm/postgres-js"
import postgres from "postgres"

import * as schema from "./schema"

/**
 * Conexion a Postgres (Supabase en produccion). En Vercel cada funcion abre
 * pocas conexiones contra el pooler de Supabase; prepare: false porque el
 * pooler en modo transaccion no admite sentencias preparadas.
 */
function connect() {
  const url = process.env.DATABASE_URL
  if (!url) {
    throw new Error("Falta DATABASE_URL.")
  }
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url)
  return postgres(url, {
    max: Number(process.env.DATABASE_POOL_MAX) || (process.env.VERCEL ? 3 : 10),
    prepare: false,
    ssl: local ? false : "require",
    idle_timeout: 20,
    connect_timeout: 10,
  })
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
