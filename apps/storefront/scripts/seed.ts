// Carga los datos iniciales (ver src/server/seed/seed.ts). Uso: pnpm db:seed
// SEED_SAMPLE_DATA=true suma puntos, catalogo, cajas y combos de muestra.
import { drizzle } from "drizzle-orm/postgres-js"
import postgres from "postgres"

import * as schema from "../src/server/db/schema"
import { seed } from "../src/server/seed/seed"

const url = process.env.DATABASE_MIGRATION_URL || process.env.DATABASE_URL
if (!url) {
  console.error("Falta DATABASE_URL.")
  process.exit(1)
}
const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url)
const client = postgres(url, { max: 1, ssl: local ? false : "require", onnotice: () => {} })

async function main() {
  try {
    await seed(drizzle(client, { schema }), { sample: process.env.SEED_SAMPLE_DATA === "true", log: console.log })
    console.log("Datos iniciales al dia.")
  } catch (error) {
    console.error("No se pudieron cargar los datos iniciales:", (error as Error).message)
    process.exitCode = 1
  } finally {
    await client.end()
  }
}

void main()
