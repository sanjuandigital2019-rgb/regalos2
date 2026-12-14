import path from "path"
import { defineConfig } from "vitest/config"

// .env.local trae TEST_DATABASE_URL y las claves de desarrollo (si existe)
try {
  process.loadEnvFile(path.resolve(__dirname, ".env.local"))
} catch {
  // En CI las variables vienen del entorno
}

// Dos grupos: "unit" (logica pura, sin base) y "db" (contra TEST_DATABASE_URL,
// una base local que los tests vacian y recrean).
export default defineConfig({
  resolve: {
    alias: {
      "server-only": path.resolve(__dirname, "src/server/testing/server-only-stub.ts"),
      "@lib": path.resolve(__dirname, "src/lib"),
      "@modules": path.resolve(__dirname, "src/modules"),
      "@server": path.resolve(__dirname, "src/server"),
    },
  },
  test: {
    globals: true,
    projects: [
      {
        extends: true,
        test: { name: "unit", include: ["src/**/*.unit.spec.ts"], environment: "node" },
      },
      {
        extends: true,
        test: {
          name: "db",
          include: ["src/**/*.db.spec.ts"],
          environment: "node",
          globalSetup: ["src/server/testing/db-global.ts"],
          setupFiles: ["src/server/testing/db-setup.ts"],
          fileParallelism: false,
          testTimeout: 30_000,
          hookTimeout: 60_000,
        },
      },
    ],
  },
})
