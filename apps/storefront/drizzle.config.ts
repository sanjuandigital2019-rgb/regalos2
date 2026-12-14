import { defineConfig } from "drizzle-kit"

// Genera las migraciones SQL a partir del esquema: pnpm db:generate
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/db/schema.ts",
  out: "./drizzle",
  casing: "snake_case",
})
