import { sql } from "drizzle-orm"

import { db } from "../db"

/** Vacia todas las tablas entre tests. */
export async function resetDb() {
  const { rows } = await db().execute<{ tablename: string }>(
    sql`select tablename from pg_tables where schemaname = 'public'`
  )
  if (rows.length) {
    await db().execute(sql.raw(`truncate ${rows.map((r) => `"${r.tablename}"`).join(", ")} restart identity cascade`))
  }
}

export { db }
