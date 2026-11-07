# Probar la plataforma gratis (Supabase + Render + Vercel)

Guía para publicar una versión de prueba sin pagar, con cuentas nuevas. Es para **probar**, no para vender: los límites gratuitos se detallan al final.

| Pieza | Servicio gratis | Para qué |
| --- | --- | --- |
| Base de datos | Supabase | PostgreSQL (500 MB) |
| API y admin | Render (plan Free) | Backend Medusa |
| Tienda | Vercel (plan Hobby) | Next.js |

La tienda en Vercel no puede incluir el backend: Medusa es un servidor que tiene que estar siempre encendido, y Vercel solo corre la tienda.

## Ver solo la tienda, sin backend (modo demo)

Para mostrar el diseño antes de tener el backend: en Vercel importá solo `apps/storefront` (botón **Import single project** al lado de *storefront*) y desplegá **sin cargar variables**. Sin `NEXT_PUBLIC_MEDUSA_BACKEND_URL` la tienda arranca en modo demo: muestra el catálogo de muestra, el asistente, "Necesito un regalo ya" y el armador de cajas con precios, y una franja avisa que todavía no se puede comprar. El carrito, la cuenta y el pago necesitan el backend.

Cuando el backend esté andando, cargá las variables del paso 4 y hacé **Redeploy**: el modo demo se apaga solo. También se puede forzar con `NEXT_PUBLIC_DEMO_MODE=true`.

## Antes de empezar

1. Creá (o usá) la cuenta de Google nueva.
2. El código está en GitHub (`leandroboc/regalos`). Vercel y Render lo leen desde ahí. Si la cuenta nueva de Vercel no es la dueña del repo, hay dos caminos: **(a)** al registrarte en Vercel y Render elegí "Continue with GitHub" e iniciá sesión con la cuenta `leandroboc` (la cuenta de Vercel es nueva, pero el repo se lee con tu GitHub); o **(b)** hacé un fork del repo a la cuenta de GitHub nueva y usá ese.

## Paso 1 · Supabase (la base de datos)

1. Entrá a https://supabase.com → **Start your project** → registrate con la cuenta de Google nueva.
2. **New project**. Organización: la que te crea por defecto (plan **Free**).
   - Name: `regalos`
   - Database Password: usá una clave **solo con letras y números** (los símbolos rompen la URL de conexión). Guardala.
   - Region: **South America (São Paulo)**.
3. Esperá 1–2 minutos a que se cree.
4. Arriba, botón **Connect** → pestaña **Connection string** → tipo **URI** → método **Session pooler**. Copiá la URL; se ve así:

   ```text
   postgresql://postgres.abcdefgh:[YOUR-PASSWORD]@aws-0-sa-east-1.pooler.supabase.com:5432/postgres
   ```

   Reemplazá `[YOUR-PASSWORD]` por tu clave. **Tiene que ser Session pooler (puerto 5432)**: la conexión "Direct" solo anda por IPv6 y Render no la soporta, y "Transaction pooler" (puerto 6543) no sirve para Medusa.
5. Guardá esa URL: es tu `DATABASE_URL`.

## Paso 2 · Crear las tablas y tu usuario (desde tu computadora)

Render gratis no tiene consola, así que esto se hace una vez desde tu máquina apuntando a Supabase. Necesitás Node 22 y pnpm (`corepack enable`).

```bash
git clone https://github.com/leandroboc/regalos.git
cd regalos
pnpm install
cp apps/backend/.env.template apps/backend/.env
```

Editá `apps/backend/.env` y cambiá estas líneas:

```text
DATABASE_URL=<la URL del Session pooler con tu clave>
DATABASE_SSL=true
REDIS_URL=
JWT_SECRET=<una frase larga al azar>
COOKIE_SECRET=<otra frase larga al azar>
```

Después:

```bash
cd apps/backend
pnpm exec medusa db:migrate      # crea las tablas y carga Argentina, puntos y catálogo de muestra
pnpm exec medusa user -e tu@email.com -p <una-contraseña>
```

La migración imprime **la clave pública de la tienda** (`pk_...`). Copiala; si la perdés, está en el admin: Configuración → Claves de API publicables.

Si querés empezar sin productos ni puntos de muestra, poné `SEED_SAMPLE_DATA=false` antes de migrar.

## Paso 3 · Render (el backend)

1. https://render.com → registrate → **New +** → **Web Service** → conectá GitHub y elegí el repo `regalos`.
2. Configuración:
   - **Branch:** `ccr-3412861c-jh27kv` (o `main` cuando lo pases ahí)
   - **Language:** Node
   - **Root Directory:** vacío
   - **Build Command:**

     ```text
     corepack enable && pnpm install --frozen-lockfile && pnpm --filter @regalos/backend build && cd apps/backend/.medusa/server && npm install
     ```

   - **Start Command:**

     ```text
     cd apps/backend/.medusa/server && npm run start
     ```

   - **Instance Type:** Free
3. **Environment Variables** (Add):

   | Variable | Valor |
   | --- | --- |
   | `NODE_VERSION` | `22.22.0` |
   | `DATABASE_URL` | la misma URL del Session pooler |
   | `DATABASE_SSL` | `true` |
   | `JWT_SECRET`, `COOKIE_SECRET` | los mismos del paso 2 |
   | `STORE_CORS` | (se completa en el paso 5) |
   | `ADMIN_CORS` | (se completa en el paso 5) |
   | `AUTH_CORS` | (se completa en el paso 5) |
   | `BACKEND_URL` | (se completa en el paso 5) |
   | `STOREFRONT_URL` | (se completa en el paso 5) |

   No cargues `REDIS_URL` (en la prueba se usa memoria), ni Mercado Pago, Resend ni S3: sin esas variables la tienda usa el pago de prueba de Medusa.
4. **Create Web Service**. Tarda unos 10 minutos en el primer build. Cuando termina te da una URL como `https://regalos-api.onrender.com`. Entrando a `https://regalos-api.onrender.com/health` tiene que decir `OK`.

## Paso 4 · Vercel (la tienda)

1. https://vercel.com → registrate con la cuenta nueva → **Add New… → Project** → importá el repo `regalos` (permití que Vercel acceda al repo en GitHub).
2. Configuración:
   - **Framework Preset:** Next.js
   - **Root Directory:** `apps/storefront` (dejá tildado "Include source files outside of the Root Directory")
   - **Branch de producción:** la misma que en Render
3. **Environment Variables:**

   | Variable | Valor |
   | --- | --- |
   | `NEXT_PUBLIC_MEDUSA_BACKEND_URL` | la URL de Render, sin `/` al final |
   | `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` | la clave `pk_...` del paso 2 |
   | `NEXT_PUBLIC_DEFAULT_REGION` | `ar` |
   | `NEXT_PUBLIC_BASE_URL` | (la URL de Vercel; si no la sabés todavía, ponés una cualquiera y la corregís después) |

4. **Deploy**. Te da una URL como `https://regalos-xxxx.vercel.app`.

## Paso 5 · Conectar los dos lados

En Render → tu servicio → **Environment**, completá con la URL de Vercel (`https://regalos-xxxx.vercel.app`) y la de Render (`https://regalos-api.onrender.com`):

| Variable | Valor |
| --- | --- |
| `STORE_CORS` | URL de Vercel |
| `ADMIN_CORS` | URL de Render |
| `AUTH_CORS` | URL de Vercel y URL de Render, separadas por coma |
| `BACKEND_URL` | URL de Render |
| `STOREFRONT_URL` | URL de Vercel |

Render redespliega solo. En Vercel, corregí `NEXT_PUBLIC_BASE_URL` con su URL y hacé **Redeploy**.

## Paso 6 · Probar

- Tienda: la URL de Vercel. Armá una caja y comprá como invitado (pago de prueba).
- Admin: `https://regalos-api.onrender.com/app` con el usuario del paso 2. Ahí ves el pedido, los puntos, el stock y la sección **Entregas** (también desde el celular).

## Límites gratuitos que tenés que conocer

- **Render Free se duerme** a los 15 minutos sin visitas: la primera carga después tarda cerca de un minuto. Tiene **512 MB de RAM**, que es justo para Medusa: si el build o el arranque muere por memoria (`out of memory`), la salida gratis es otra: Railway da un crédito de prueba de unos 5 USD, suficiente para algunas semanas de prueba, y el procedimiento es el mismo.
- **Supabase Free pausa el proyecto** tras 1 semana sin actividad (se reactiva con un clic en su panel) y tiene 500 MB de base.
- **Las fotos que subas al admin se pierden** cuando Render redespliega: en la prueba usá las del catálogo de muestra, o configurá el almacenamiento S3 (Supabase Storage tiene una opción compatible con S3 gratis, y Cloudflare R2 también).
- **Sin emails ni cobros reales:** Resend y Mercado Pago se agregan después con sus variables (ver el README).
- Esto no reemplaza al despliegue de producción de [despliegue.md](despliegue.md).
