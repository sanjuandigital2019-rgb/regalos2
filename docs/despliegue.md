# Puesta en producción: Supabase y Vercel

Guía paso a paso para dejar RegalarIA vendiendo. Todo corre en **Vercel** (la app) y **Supabase** (base y fotos). Aparte se usan las cuentas de Mercado Pago, Resend, Google Cloud y DeepSeek, que no alojan nada: solo dan claves.

Las claves se cargan **solo** en el panel de Vercel, nunca en el repositorio. Conviene que todas las cuentas estén a nombre del negocio y tengan verificación en dos pasos.

## Costos

| Servicio | Plan recomendado | Por qué |
| --- | --- | --- |
| Vercel | Pro, 20 USD/mes | El plan Hobby es solo para uso no comercial. Sirve para probar. |
| Supabase | Pro, 25 USD/mes | El plan Free pausa el proyecto tras una semana sin uso y no tiene copias de seguridad para restaurar. Sirve para probar. |
| Mercado Pago | Sin costo fijo | Comisión por venta |
| Resend | Free hasta 3.000 mails/mes | |
| Google Maps | 10.000 consultas de Geocoding gratis por mes | Poné una alerta de presupuesto |
| DeepSeek | Pago por uso, centavos | Los límites del código evitan sorpresas |

## Paso 0 · Generar los tres secretos

Corré esto **tres veces** en una terminal, una por cada secreto: `SESSION_SECRET`, `GIFT_CODE_SECRET` y `CRON_SECRET`. Guardá los valores en un gestor de contraseñas.

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

No los cambies después de lanzar:

- Si cambiás `SESSION_SECRET`, se cierran todas las sesiones.
- Si cambiás `GIFT_CODE_SECRET`, dejan de andar los QR ya impresos.

## Paso 1 · Supabase

1. **El proyecto.** Si no lo creaste todavía, la región tiene que ser *South America (São Paulo)*. Guardá la contraseña de la base.
2. **Apagar la Data API.** Andá a Project Settings → **Data API** y desactivá *Enable Data API*.
   - La app no la usa: se conecta directo a Postgres desde el servidor.
   - Además, todas las tablas tienen RLS sin políticas. Así nadie puede leer datos desde afuera.
3. **Conexiones a la base.** Tocá el botón **Connect** (arriba). En *Connection string* (URI):
   - **Transaction pooler** (puerto **6543**) → va en `DATABASE_URL`.
   - **Session pooler** (puerto **5432**) → va en `DATABASE_MIGRATION_URL`.
   - En las dos, reemplazá `[YOUR-PASSWORD]` por la contraseña de la base.
   - Si la contraseña tiene símbolos como `@`, `#` o `/`, cambiala por una de solo letras y números: los símbolos rompen la URL. Se cambia en Database → Settings → *Reset database password*.
   - No uses la *Direct connection*: Vercel no tiene IPv6.
4. **Bucket de fotos.** Andá a Storage → **New bucket**:
   - Nombre: `productos`.
   - **Public bucket**: activado.
   - *Allowed MIME types*: `image/jpeg, image/png, image/webp, image/avif`.
   - *File size limit*: `4 MB`.
5. **Claves.** Andá a Project Settings → **API Keys**:
   - *Project URL* (`https://xxxx.supabase.co`) → va en `SUPABASE_URL`.
   - En la pestaña **Legacy API keys**, la clave **service_role** (empieza con `eyJ`) → va en `SUPABASE_SERVICE_ROLE_KEY`.
   - Esta clave salta todos los permisos: va solo en Vercel y nunca con `NEXT_PUBLIC_`.
6. **Copias de seguridad.** En el plan Pro, revisá en Database → Backups que estén las diarias.

No hace falta crear tablas a mano: las crea el primer deploy.

## Paso 2 · Mercado Pago

1. Entrá a https://www.mercadopago.com.ar/developers → **Tus integraciones**.
   - Creá una aplicación del tipo *Pagos online*, con el producto *Checkout Pro*.
2. Andá a **Credenciales de producción** y copiá el *Access Token*, que empieza con `APP_USR-`. Va en `MERCADOPAGO_ACCESS_TOKEN`.
   - El token de prueba (`TEST-...`) sirve para una vista previa, pero en producción el build lo rechaza a propósito.
3. Andá a **Webhooks** → *Configurar notificaciones* → **Modo productivo**:
   - URL: `https://TU-DOMINIO/api/webhooks/mercadopago`.
   - Evento: **Pagos**. Guardá.
   - Copiá la **clave secreta** que aparece. Va en `MERCADOPAGO_WEBHOOK_SECRET`.
4. Opcional: `MERCADOPAGO_MAX_INSTALLMENTS` con el máximo de cuotas.

## Paso 3 · Resend (emails)

1. En https://resend.com, andá a **Domains** → *Add domain* y cargá el dominio del negocio.
2. Copiá los registros DNS que te da (SPF, DKIM y MX) en el proveedor del dominio. Esperá a que diga *Verified*.
3. Andá a **API Keys** → *Create API key* con permiso *Sending access* → va en `RESEND_API_KEY`.
4. `RESEND_FROM` es el remitente, por ejemplo `RegalarIA <hola@tudominio.com.ar>`. Tiene que ser del dominio verificado.

Sin Resend no salen la confirmación de compra, el aviso de entrega, los recordatorios ni la recuperación de contraseña. Por eso el build de producción lo exige.

## Paso 4 · Google Cloud

**Maps (calcular el envío):**

1. En https://console.cloud.google.com, creá un proyecto y activá la facturación. Sin facturación, la API no responde.
2. Andá a APIs y servicios → Biblioteca y activá **Geocoding API**.
3. Andá a Credenciales → *Crear credenciales* → **Clave de API**. Restringila a la *Geocoding API*.
   - No le pongas restricción por sitio ni por IP: la usa el servidor de Vercel, que no tiene IP fija.
   - Va en `GOOGLE_MAPS_API_KEY`.
4. Andá a Facturación → **Presupuestos y alertas** y creá una alerta, por ejemplo de 10 USD.

**Ingresar con Google (opcional):**

1. En Google Auth Platform → *Pantalla de consentimiento*: elegí tipo **Externo**, cargá el nombre RegalarIA y el email de soporte, y publicala.
2. Andá a Clientes → *Crear cliente* → **Aplicación web**:
   - *Orígenes autorizados*: `https://TU-DOMINIO`
   - *URI de redireccionamiento*: `https://TU-DOMINIO/ar/auth/google/callback`
3. Copiá el ID y el secreto. Van en `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET`.

## Paso 5 · DeepSeek (IA)

En https://platform.deepseek.com → **API keys**, creá una clave nueva a nombre del negocio. Va en `DEEPSEEK_API_KEY`.

La clave que pasó tu compañero en un archivo `.env` ya circuló por fuera: **borrala en su cuenta y usá una nueva**.

## Paso 6 · Vercel

### Configuración del proyecto

1. Entrá a Project → Settings → **General**:
   - **Root Directory**: `apps/storefront`.
   - **Framework Preset**: Next.js.
   - **Node.js Version**: 22.x.
   - No hace falta tocar *Build Command* ni *Install Command*. Vercel usa solo el script `vercel-build`, que hace tres cosas: aplica las migraciones, carga los datos iniciales y compila.
2. Andá a Settings → **Functions** → *Function Region*: elegí **São Paulo (gru1)**, la misma zona que Supabase.
3. Andá a Settings → **Domains** y agregá tu dominio. Seguí las instrucciones de DNS.

### Variables de entorno

Se cargan en Settings → **Environment Variables**, marcando solo **Production**.

| Variable | Valor | Obligatoria |
| --- | --- | --- |
| `DATABASE_URL` | Transaction pooler de Supabase (6543) | Sí |
| `DATABASE_MIGRATION_URL` | Session pooler de Supabase (5432) | Sí |
| `NEXT_PUBLIC_BASE_URL` | `https://TU-DOMINIO` (sin `/` al final) | Sí |
| `SESSION_SECRET` | Secreto del paso 0 | Sí |
| `GIFT_CODE_SECRET` | Secreto del paso 0 | Sí |
| `CRON_SECRET` | Secreto del paso 0 | Sí |
| `SUPABASE_URL` | Project URL | Sí |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role | Sí |
| `MERCADOPAGO_ACCESS_TOKEN` | `APP_USR-...` | Sí |
| `MERCADOPAGO_WEBHOOK_SECRET` | Clave secreta del webhook | Sí |
| `RESEND_API_KEY` | `re_...` | Sí |
| `RESEND_FROM` | `RegalarIA <hola@tudominio.com.ar>` | Sí |
| `GOOGLE_MAPS_API_KEY` | Clave de Geocoding | Sí |
| `DEEPSEEK_API_KEY` | Clave nueva | Para la IA |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Del cliente OAuth | Para ingresar con Google |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Tu email y una contraseña de 10 caracteres o más | Solo en el primer deploy |
| `SEED_SAMPLE_DATA` | `false` para vender; `true` solo en un proyecto de prueba | No |
| `MERCADOPAGO_MAX_INSTALLMENTS` | Por ejemplo `6` | No |
| `MIN_SINGLE_ITEM_PRICE` | Precio mínimo para vender un producto suelto, fuera de una caja (por defecto 10000) | No (lo decide Alejandro) |
| `REQUIRE_ACCOUNT_TO_BUY` | `true` (por defecto) o `false` | No |
| `MODO_DEMO` | `true` para mostrar la tienda y el panel sin Mercado Pago, Resend ni Google Maps (no cobra ni manda mails). Borrala para vender | No |

`CRON_SECRET` lo usa Vercel solo para llamar a la tarea diaria.

Si falta alguna variable obligatoria o un secreto tiene menos de 32 caracteres, el build de producción **se corta y dice cuál falta**. Lo mismo si la URL no empieza con https o si el token de Mercado Pago es de prueba.

### El primer deploy

1. Hacé **Deploy** (o *Redeploy* sin caché). En los logs del build tienen que aparecer:
   - `Migraciones al dia.`
   - `Primer administrador creado: ...`
2. Borrá `ADMIN_PASSWORD` de las variables. Ya no hace falta y no conviene que quede ahí.
3. Las vistas previas (*Preview*) **no** migran ni cargan datos: no tocan la base real.

## Paso 7 · Cargar el negocio

Entrá a `https://TU-DOMINIO/admin` con el administrador.

1. **Puntos aliados:** cargá cada punto con su dirección (las coordenadas se buscan solas), su horario y cuántos pedidos puede preparar por franja.
2. **Envíos:** revisá la tarifa, las franjas y los feriados que carga el sistema.
3. **Categorías** y **Productos:** cargá cada producto con su foto, su precio y su SKU. Publicalo cuando esté listo.
4. **Stock por punto:** cargá el stock, a mano o con la planilla CSV.
5. **Cajas y combos:** creá un producto por cada caja física y después la caja que lo usa.
6. **Equipo:** sumá a los Guardianes, que solo ven Entregas.

## Paso 8 · Prueba antes de abrir

1. Hacé una compra real chica con tu tarjeta.
2. Revisá el pedido:
   - figura **Pagado** en Pedidos;
   - aparece su entrega;
   - llegó el email.
3. En Mercado Pago, mirá que la notificación del webhook haya respondido 200.
4. Desde el pedido en el panel, devolvé la compra y mirá que vuelva el dinero.
5. Abrí `https://TU-DOMINIO/api/ready`: tiene que decir `{"ok":true}`. Podés usarla en un monitor gratis, como UptimeRobot.

## Tareas automáticas

`vercel.json` programa `/api/cron/diario` todos los días a las 7 de Argentina. Hace todo esto:

- consulta en Mercado Pago los pagos pendientes;
- vence los pedidos sin pagar;
- pasa a la cola los regalos del día;
- manda los agradecimientos de las 24 horas y los recordatorios de fechas;
- deja el resumen de reposición;
- limpia sesiones viejas.

Las tareas urgentes no dependen del cron:

- los regalos del día pasan a la cola al abrir Entregas;
- los pedidos vencidos liberan su stock cuando alguien compra;
- los pagos se confirman por el webhook y al volver de Mercado Pago.

Se ve en Vercel → Settings → **Cron Jobs**, donde también se puede correr a mano.

## Desarrollo local

```powershell
powershell -File scripts/dev-db.ps1 start
```

```powershell
corepack pnpm install
```

```powershell
corepack pnpm dev
```

- Las variables van en `apps/storefront/.env.local`. La lista está en `.env.template`.
- Sin Mercado Pago, la compra usa un pago de prueba.
- Sin Google Maps, todas las direcciones caen en el Obelisco.
- Sin Supabase, las fotos quedan en `apps/storefront/.uploads`.
- Tests: `corepack pnpm --filter @regalos/storefront test`. Necesitan `TEST_DATABASE_URL`.
