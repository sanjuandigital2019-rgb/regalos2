import { drizzle } from "drizzle-orm/postgres-js"
import { migrate } from "drizzle-orm/postgres-js/migrator"
import path from "path"
import postgres from "postgres"

/**
 * Antes de los tests de base: deja la base de prueba vacia y con las
 * migraciones. Solo acepta una base local cuyo nombre termine en _test, para
 * que nunca se borre otra por error.
 */
export function testDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL
  if (!url) {
    throw new Error("Falta TEST_DATABASE_URL (una base local que termine en _test).")
  }
  const parsed = new URL(url)
  if (!["localhost", "127.0.0.1"].includes(parsed.hostname) || !parsed.pathname.endsWith("_test")) {
    throw new Error("TEST_DATABASE_URL tiene que ser una base local cuyo nombre termine en _test.")
  }
  return url
}

export default async function setup() {
  const client = postgres(testDatabaseUrl(), { max: 1, onnotice: () => {} })
  try {
    await client.unsafe(
      "drop schema if exists public cascade; drop schema if exists drizzle cascade; create schema public;"
    )
    await migrate(drizzle(client), { migrationsFolder: path.resolve(__dirname, "../../../drizzle") })
  } finally {
    await client.end()
  }
}
