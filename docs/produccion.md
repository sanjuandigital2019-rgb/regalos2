# Puesta en producción paso a paso

Guía para dejar RegalarIA vendiendo de verdad. El código ya está listo: el backend **no arranca** si falta alguna variable de producción y dice cuál (ver `apps/backend/src/lib/production-env.ts`). Lo que queda son cuentas, claves y DNS, que tienen que estar a nombre del negocio.

Todas las claves se cargan en el panel de cada servicio (Render y Vercel), nunca en el repositorio.

## 0. Cuentas a nombre del negocio

Con un email del negocio (no personal), y con verificación en dos pasos:

| Servicio | Para qué | Costo aproximado |
| --- | --- | --- |
| GitHub | El código | Gratis |
| Render (plan Starter) | Backend y admin, siempre encendido | ~7 USD/mes |
| Vercel | La tienda | Gratis (Hobby) o 20 USD/mes (Pro, para uso comercial) |
| Supabase o Neon | PostgreSQL con backups diarios | 0–25 USD/mes |
| Upstash | Redis | 0–10 USD/mes |
| Cloudflare | Dominio, DNS y fotos (R2) | ~1 USD/mes + R2 casi gratis |
| Mercado Pago | Cobros | Comisión por venta |
| Resend | Emails | Gratis hasta 3.000/mes |
| Google Cloud | Mapas (envío) e ingreso con Google | Crédito mensual gratuito de Maps |

Los precios son de listas públicas y cambian: se confirman al contratar. Vercel Hobby no admite uso comercial según sus términos, así que para vender corresponde el plan Pro.

## 1. Dominio

En Cloudflare se compra o se pasa el dominio (por ejemplo `regalaria.com.ar`; los `.com.ar` se registran en NIC Argentina y se delegan a Cloudflare). Quedan tres nombres:

| Nombre | Apunta a |
| --- | --- |
| `regalaria.com.ar` y `www` | La tienda en Vercel |
| `api.regalaria.com.ar` | El backend en Render (admin en `/app`) |
| `fotos.regalaria.com.ar` | El bucket de R2 |

## 2. Base de datos (PostgreSQL)

1. Crear el proyecto en Supabase (o Neon) en **East US (North Virginia)**, la misma zona que Render. La contraseña de la base conviene que sea solo letras y números (el botón *Generate a password* sirve): un símbolo como `@` o `#` rompe la cadena de conexión si no se codifica.
2. **Apagar la Data API.** Supabase publica por defecto las tablas del esquema `public` a través de una API con una clave pública, y las de Medusa no tienen reglas RLS: cualquiera podría leer o cambiar pedidos y clientes. Al crear el proyecto se elige *Only Connection String*; si ya está creado, en Project Settings → Data API se desactiva. La tienda no usa esa API: solo el backend se conecta, con la contraseña.
3. Copiar la cadena de conexión de tipo *Session pooler* (puerto 5432) como `DATABASE_URL`. La conexión directa es solo IPv6 y Render no la alcanza; el *Transaction pooler* (6543) no sirve para Medusa.
4. **Backups:** el plan pago de Supabase hace backups diarios con 7 días de retención. En el gratis no hay backups: no sirve para producción. Antes de cada cambio grande, además, se puede bajar una copia con `pg_dump`.

## 3. Redis (Upstash)

1. Crear una base Redis en Upstash, región **us-east-1**.
2. Copiar la URL `rediss://...` como `REDIS_URL`.

Medusa la usa para los eventos, las tareas programadas (aviso a las 24 h, pase de programados a pedido, resumen de reposición) y los bloqueos. Los límites de la IA también se cuentan ahí.

## 4. Fotos (Cloudflare R2)

1. En Cloudflare → R2 → crear el bucket `regalaria-fotos`.
2. En el bucket → Settings → **Custom domain**: `fotos.regalaria.com.ar`.
3. R2 → **Manage API tokens** → crear un token con permiso *Object Read & Write* solo para ese bucket.
4. Variables:

| Variable | Valor |
| --- | --- |
| `S3_BUCKET` | `regalaria-fotos` |
| `S3_FILE_URL` | `https://fotos.regalaria.com.ar` |
| `S3_ENDPOINT` | `https://<id-de-cuenta>.r2.cloudflarestorage.com` |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Las del token |
| `S3_REGION` | `auto` |
| `S3_ACL` | `false` (R2 no usa ACL) |

**Cómo se cargan las fotos:** en el admin → Productos → el producto → **Media** → subir y marcar la miniatura (*thumbnail*). La miniatura es la que se ve en el catálogo, el carrito y la Experiencia; las demás se ven en la ficha del producto. Reglas:

- Solo JPG, PNG, WebP o AVIF de hasta 8 MB cada una, y hasta 10 por vez. Se revisa el contenido real del archivo, no solo el nombre: un SVG, un HTML o un archivo renombrado se rechaza.
- Conviene subirlas cuadradas, de 1000 a 1500 px de lado, y que pesen menos de 500 KB. Si un producto no tiene foto, la tienda muestra su dibujo.
- La Experiencia toma los cambios en hasta 2 minutos.

En desarrollo, sin `S3_BUCKET`, las fotos se guardan en `apps/backend/static` y se sirven desde `http://localhost:9000/static`. En producción el backend no arranca sin el bucket, y `S3_FILE_URL` tiene que usar https.

## 5. Mercado Pago

1. En [Tus integraciones](https://www.mercadopago.com.ar/developers/panel/app) crear una aplicación de **Checkout Pro** con la cuenta del negocio.
2. **Credenciales de producción** → copiar el *Access Token* (empieza con `APP_USR-`) como `MERCADOPAGO_ACCESS_TOKEN`. El backend rechaza uno de prueba (`TEST-`) en producción.
3. **Webhooks** → modo productivo:
   - URL: `https://api.regalaria.com.ar/hooks/payment/mercadopago_mercadopago`
   - Evento: **Pagos**.
   - Copiar la **clave secreta** como `MERCADOPAGO_WEBHOOK_SECRET`. Cada aviso se verifica con su firma; uno sin firma válida se ignora.
4. Cuotas: `MERCADOPAGO_MAX_INSTALLMENTS` limita la cantidad máxima. Si se deja vacía, decide Mercado Pago.
5. En el admin → Configuración → Regiones → Argentina: dejar **Mercado Pago** como proveedor de pago.
6. **Devoluciones:** desde el pedido en el admin (Reembolsar). El backend las hace en Mercado Pago.

## 6. Emails (Resend)

1. En Resend → Domains → agregar `regalaria.com.ar`.
2. Cargar en Cloudflare los registros DNS que muestra Resend: **SPF** (TXT), **DKIM** (TXT) y el MX de envío. Agregar también **DMARC**:

   ```text
   _dmarc.regalaria.com.ar  TXT  "v=DMARC1; p=quarantine; rua=mailto:dmarc@regalaria.com.ar"
   ```

3. Esperar a que figure **Verified**.
4. API Keys → crear una con permiso *Sending access* para ese dominio → `RESEND_API_KEY`.
5. `RESEND_FROM`: `RegalarIA <hola@regalaria.com.ar>`.

## 7. Google Cloud (mapas e ingreso con Google)

**Mapas (obligatorio):**

1. Crear el proyecto y habilitar **Geocoding API**. Hace falta una cuenta de facturación.
2. Credenciales → crear una clave de API → **restringirla** a la Geocoding API. La usa solo el servidor, así que no se restringe por sitio web.
3. Cargarla como `GOOGLE_MAPS_API_KEY`.
4. En Facturación → Presupuestos, crear una alerta (por ejemplo 20 USD) para enterarse si el uso se dispara.

**Ingreso con Google (opcional):**

1. Pantalla de consentimiento OAuth: tipo *Externo*, nombre RegalarIA, dominio `regalaria.com.ar`, y publicarla.
2. Credenciales → ID de cliente OAuth → *Aplicación web*:
   - Orígenes autorizados: `https://regalaria.com.ar`
   - URI de redirección: `https://regalaria.com.ar/ar/auth/google/callback`
3. Copiar `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET`. Sin ellas la tienda no muestra el botón de Google.

## 8. Backend en Render

1. Render → **New → Blueprint** → elegir el repositorio. Toma `render.yaml`: plan Starter, migraciones en cada arranque y `/health` como chequeo.
2. Completar las variables marcadas `sync: false`:
   - `DATABASE_URL`, `REDIS_URL`.
   - `STOREFRONT_SHARED_SECRET`: generar una al azar, por ejemplo con `openssl rand -hex 32`. La misma va en Vercel.
   - Mercado Pago, Resend, R2, Google y los datos del primer administrador (`ADMIN_EMAIL`, `ADMIN_PASSWORD`).
3. `JWT_SECRET`, `COOKIE_SECRET` y `GIFT_CODE_SECRET` los genera Render.
4. Cambiar `STOREFRONT_URL` y `STORE_CORS` a `https://regalaria.com.ar`.
5. Settings → Custom Domains → `api.regalaria.com.ar`, y crear el CNAME en Cloudflare (sin proxy, nube gris, para que Render emita el certificado).
6. `BACKEND_URL` sale sola de la URL de Render. Con dominio propio, cargarla como `https://api.regalaria.com.ar`.

Si falta algo, el deploy falla con la lista de lo que falta: se corrige y se vuelve a desplegar.

## 9. Tienda en Vercel

1. Importar el repositorio con raíz `apps/storefront`.
2. Variables:

| Variable | Valor |
| --- | --- |
| `NEXT_PUBLIC_MEDUSA_BACKEND_URL` | `https://api.regalaria.com.ar` |
| `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` | La `pk_...` del admin (Configuración → Claves publicables) |
| `NEXT_PUBLIC_DEFAULT_REGION` | `ar` |
| `NEXT_PUBLIC_BASE_URL` | `https://regalaria.com.ar` |
| `STOREFRONT_SHARED_SECRET` | La misma del backend. Sin `NEXT_PUBLIC_`: solo la ve el servidor. |

3. Domains → `regalaria.com.ar` y `www.regalaria.com.ar`, con los registros que indica Vercel.

## 10. Monitoreo y errores

- **Disponibilidad:** en UptimeRobot o Better Stack (tienen planes gratis), crear dos monitores cada 5 minutos con aviso por email o WhatsApp:
  - `https://api.regalaria.com.ar/ready`: prueba la base y Redis, y responde 503 si alguna falla.
  - `https://regalaria.com.ar`: la tienda.
- **Logs:** Render (Logs) y Vercel (Logs) guardan lo que pasa en el servidor. En Render se puede crear un *Log Stream* hacia Better Stack para guardarlos más tiempo y armar alertas por errores.
- **Gasto de IA:** `AI_MAX_PER_HOUR` y `AI_MAX_PER_DAY` ponen un tope a las llamadas. Conviene además fijar un límite de gasto mensual en DeepSeek o Anthropic.

## 11. Antes de abrir

1. Entrar al admin con el primer usuario y crear los Guardianes (Equipo).
2. Cargar los puntos aliados, los productos con fotos y datos de regalo, el stock, los tamaños de caja, los combos, la tarifa de envío, las franjas y los feriados.
3. Hacer una compra real con un monto chico. Revisar que llegan el email de confirmación y la ficha de Entregas, y que el pago figura en Mercado Pago. Después, devolverla desde el admin.
4. Revisar en Resend que los emails salieron sin rebotes.
