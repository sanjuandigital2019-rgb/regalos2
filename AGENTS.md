# AGENTS.md

## Project

Gift-assistant commerce platform for Argentina ("RegalarIA"). One Next.js 15 app in `apps/storefront` deployed on Vercel, with Supabase Postgres (via Drizzle) and Supabase Storage. Read [docs/arquitectura.md](./docs/arquitectura.md) before changing the domain (glossary, tables, checkout flow, delivery states). Production setup: [docs/despliegue.md](./docs/despliegue.md).

- Customer-facing text is Spanish (Argentina, voseo) with proper accents; code identifiers and comments are English or unaccented Spanish.
- Pure business logic lives in `apps/storefront/src/server/domain/` and has unit tests; keep database access out of it.
- Prices are integer ARS (4500 = $4.500).

## Directory Structure

```text
apps/storefront/
  src/app/[countryCode]/   Store pages (/ar/...)
  src/app/admin/           Staff panel (/admin), server actions in actions.ts
  src/app/api/             Mercado Pago webhook, payment return, search, cron, ready, dev photos
  src/lib/data/            Server actions used by the store
  src/server/              Server-only code: db/, domain/, checkout/, admin/, auth/, jobs.ts
  drizzle/                 SQL migrations (generated; 0001_rls is custom)
  scripts/                 migrate.mjs, seed.ts
apps/android/              Kotlin app wrapping the same store and panel (see docs/app-android.md); web bridge in src/lib/app.ts
docs/                      Guides and architecture
scripts/dev-db.ps1         Local PostgreSQL on port 5440 (Windows)
```

## Package Manager

pnpm 10.11.1 through corepack (`corepack pnpm ...`). Never introduce another lockfile or hand-edit `pnpm-lock.yaml`.

## Commands (run in `apps/storefront`)

```bash
corepack pnpm dev            # http://localhost:8000
corepack pnpm typecheck
corepack pnpm lint
corepack pnpm test           # vitest: "unit" and "db" projects; db needs TEST_DATABASE_URL (local, name ending in _test)
corepack pnpm db:generate    # after changing src/server/db/schema.ts
corepack pnpm db:migrate
corepack pnpm db:seed
```

## Code Style

- No semicolons. Double quotes, 2-space indent. Prettier: `--no-semi --print-width 120 --trailing-comma es5`.
- Files: kebab-case. Types: PascalCase. Functions/variables: camelCase. DB columns: snake_case.
- No emojis in code, comments, or commit messages.

## Conventions

- Every staff action checks the role with `requireStaff` (admin pages use `staffPage()`).
- Catalog changes call `revalidateTag("catalogo")`.
- Business errors are `AppError` with a message the user can read; `errorMessage()` turns them into UI text.
- Server code never goes into a client component bundle.

## Off-Limits

- `.next/`, `.uploads/`, `.turbo/` — generated.
- `pnpm-lock.yaml` — change it only through pnpm.
- `apps/android/keystore.properties`, `*.jks` — signing secrets; never commit or print.
- `.env*` files except `.env.template` — never commit, print, or copy secret values. Document new variables in `.env.template`.
- Migrations already deployed in `drizzle/` — add a new one instead of rewriting.
- Don't run destructive DB commands against the user's databases without explicit confirmation.
