# RegalarIA — plataforma asistente de regalos



Tienda online con lógica de asistente: ayuda a encontrar, armar, programar y entregar regalos desde una red de puntos aliados que guardan stock de la empresa.

Es **una sola app Next.js** (`apps/storefront`) publicada en **Vercel**, con la base y las fotos en **Supabase**. Cobra con Mercado Pago, manda emails con Resend, ubica direcciones con Georef (o Google Maps, opcional) y usa DeepSeek para la IA.

- **Puesta en producción paso a paso (Supabase, Vercel y todas las variables):** [docs/despliegue.md](docs/despliegue.md)
- **App de Android (compilar, firmar y publicar en Google Play):** [docs/app-android.md](docs/app-android.md)
- **Arquitectura y modelo de datos:** [docs/arquitectura.md](docs/arquitectura.md)
- **Decisión de dejar Medusa:** [docs/plan-vercel-supabase.md](docs/plan-vercel-supabase.md)
- **Presupuesto y plan por hitos:** [docs/presupuesto.md](docs/presupuesto.md)

## Qué hace

| Parte | Dónde |
| --- | --- |
| Tienda: catálogo con filtros de regalo, asistente, "Necesito un regalo ya", Experiencia 3D, armado de cajas con dedicatoria (con ayuda de IA), Chispa | `/ar` |
| Compra: dirección, fecha y franja, envío cotizado desde el punto más cercano con stock, pago con Mercado Pago | `/ar/checkout` |
| Cuenta: pedidos, direcciones, personas y fechas con recordatorios, ingreso con Google | `/ar/account` |
| Página del regalo (QR, con la dedicatoria y sin precios) | `/ar/regalo/...` |
| Panel del equipo: entregas, pedidos y devoluciones, productos con fotos, stock por punto, puntos aliados, envíos, cajas y combos, ventas con resumen de IA, equipo, ayuda | `/admin` |

Roles del panel: **Administrador** ve todo; **Guardián** solo Entregas y Ayuda.

## Estructura

```text
apps/storefront/
  src/app/        Páginas de la tienda (/ar), panel (/admin) y API (/api)
  src/server/     Código de servidor: base (Drizzle), checkout, panel, lógica pura con tests
  drizzle/        Migraciones SQL
  scripts/        migrate.mjs y seed.ts (los corre el build de Vercel en producción)
apps/android/     App de Android (Kotlin): la misma tienda y panel, con barra, cámara e impresión nativas
docs/             Guías, arquitectura, presupuesto y manuales
scripts/          dev-db.ps1: base local de desarrollo en Windows
```

## Desarrollo local

Requisitos: Node.js 22.22 o superior y pnpm 10 (`corepack enable`).

```powershell
powershell -File scripts/dev-db.ps1 start
```

```powershell
corepack pnpm install
```

```powershell
corepack pnpm dev
```

- Copiá `apps/storefront/.env.template` a `apps/storefront/.env.local` y completá `DATABASE_URL` y `SESSION_SECRET`.
- Para cargar la base: `corepack pnpm db:migrate` y después `corepack pnpm db:seed`. Con `SEED_SAMPLE_DATA=true` suma puntos, productos y combos de muestra.
- Tienda: http://localhost:8000/ar · Panel: http://localhost:8000/admin

En desarrollo, lo que falta se reemplaza solo:

| Falta | Qué pasa |
| --- | --- |
| Mercado Pago | La compra usa un pago de prueba |
| Clave de Google Maps | Las direcciones caen en el Obelisco |
| Supabase Storage | Las fotos quedan en `apps/storefront/.uploads` |
| Resend | Los emails se muestran en la consola |

## Comandos

| Comando (en `apps/storefront`) | Qué hace |
| --- | --- |
| `corepack pnpm dev` | Servidor de desarrollo en el puerto 8000 |
| `corepack pnpm test` | Tests de lógica y de base (necesita `TEST_DATABASE_URL`) |
| `corepack pnpm typecheck` | Tipos |
| `corepack pnpm lint` | Lint |
| `corepack pnpm db:generate` | Genera una migración después de cambiar `src/server/db/schema.ts` |
| `corepack pnpm db:migrate` / `db:seed` | Aplica migraciones / carga datos iniciales |

GitHub Actions corre lint, tipos, tests y build en cada push.

## Planilla de stock

Columnas `sku`, `punto` (el nombre como figura en Puntos aliados), `cantidad` y opcionalmente `modo` (`fijar` o `sumar`). Acepta el formato de Excel en español (separado por `;`). Si alguna fila tiene un error, no se aplica ninguna.

```csv
sku;punto;cantidad;modo
CHOCO-PREMIUM;Punto Centro;10;fijar
VINO-MALBEC;Punto Sur;6;sumar
```

## Pendientes conocidos

- Probar Mercado Pago, Resend y Google con las cuentas reales del negocio (paso 8 de [docs/despliegue.md](docs/despliegue.md)).
- Decidir si los productos de menos de $10.000 se venden sueltos (`MIN_SINGLE_ITEM_PRICE`).
- El filtro por edad del catálogo.
- Los manuales HTML de `docs/manuales` describen todavía el panel de Medusa.
