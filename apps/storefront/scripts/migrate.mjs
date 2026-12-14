// Aplica las migraciones pendientes de ./drizzle a DATABASE_URL.
// En Vercel corre antes del build solo en produccion (VERCEL_ENV=production):
// las vistas previas no tocan la base real. Uso local: pnpm db:migrate
import { drizzle } from "drizzle-orm/postgres-js"
import { migrate } from "drizzle-orm/postgres-js/migrator"
import postgres from "postgres"

const onVercel = Boolean(process.env.VERCEL)
if (onVercel && process.env.VERCEL_ENV !== "production") {
  console.log("Vista previa: no se aplican migraciones.")
  process.exit(0)
}

// Para migrar conviene la conexion de sesion (puerto 5432), no la de transacciones.
const url = process.env.DATABASE_MIGRATION_URL || process.env.DATABASE_URL
if (!url) {
  console.error("Falta DATABASE_URL para aplicar las migraciones.")
  process.exit(1)
}

const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url)
const client = postgres(url, { max: 1, ssl: local ? false : "require", onnotice: () => {} })
try {
  await migrate(drizzle(client), {
    migrationsFolder: new URL("../drizzle", import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1"),
  })
  console.log("Migraciones al dia.")
} catch (error) {
  console.error("No se pudieron aplicar las migraciones:", error.message)
  process.exitCode = 1
} finally {
  await client.end()
}
