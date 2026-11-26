# Probar la plataforma gratis (Supabase + Render + Vercel)

Guía para dejar la plataforma andando completa (tienda, admin, carrito, compra con pago de prueba, panel de Entregas) sin pagar nada. Es para **probar**, no para vender: los límites gratuitos están al final.

| Pieza | Servicio gratis | Para qué |
| --- | --- | --- |
| Tienda | Vercel (Hobby) | Next.js, ya publicada en https://regalos2-x3y6.vercel.app |
| API y admin | Render (Free) | Backend Medusa, se configura solo con `render.yaml` |
| Base de datos | Supabase (Free) | PostgreSQL, 500 MB |
| Fotos que subas | Supabase Storage (Free) | 1 GB, para que no se borren en cada deploy |
| Mantenerlo despierto | cron-job.org (gratis) | Una visita cada 10 minutos al backend |

Vercel no puede correr el backend: Medusa es un servidor que tiene que estar siempre encendido.

## Modo demo (lo que se ve hoy)

Mientras la tienda en Vercel no tenga `NEXT_PUBLIC_MEDUSA_BACKEND_URL`, funciona en **modo demo**: muestra el catálogo de muestra con sus fotos, el asistente, "Necesito un regalo ya" y el armador de cajas con precios, y una franja avisa que todavía no se puede comprar. Cuando cargás las variables del paso 3 y hacés Redeploy, el modo demo se apaga solo. También se puede forzar con `NEXT_PUBLIC_DEMO_MODE=true`.

## Paso 1 · Supabase (la base de datos)

1. https://supabase.com → **Start your project** → registrate.
2. **New project**:
   - Name: `regalos`
   - Database Password: **solo letras y números** (los símbolos rompen la URL). Guardala.
   - Region: **East US (North Virginia)**. Tiene que ser la misma zona que Render; si la base queda lejos del servidor, cada página tarda varios segundos.
3. Cuando termine de crearse: botón **Connect** → **Connection string** → **URI** → método **Session pooler** (puerto 5432). Copiá la URL y reemplazá `[YOUR-PASSWORD]` por tu clave:

   ```text
   postgresql://postgres.abcdefgh:TuClave123@aws-0-us-east-1.pooler.supabase.com:5432/postgres
   ```

   No uses "Direct connection" (Render no la soporta) ni "Transaction pooler" (puerto 6543, Medusa no anda con ese).

## Paso 2 · Render (el backend), con el Blueprint

El repo trae un `render.yaml` con todo armado: cómo se compila, cómo arranca, las migraciones, los datos iniciales y tu usuario del admin.

1. https://render.com → registrate con **GitHub** (la cuenta que tiene el repo `regalos2`).
2. **New +** → **Blueprint** → elegí el repo `regalos2` → rama `main`.
3. Render muestra el servicio `regalos2-api` y te pide tres datos:

   | Variable | Qué poner |
   | --- | --- |
   | `DATABASE_URL` | la URL del paso 1 |
   | `ADMIN_EMAIL` | el email con el que vas a entrar al admin |
   | `ADMIN_PASSWORD` | la contraseña del admin |

4. **Apply**. El primer deploy tarda 10 a 15 minutos.
5. Cuando termine, abrí **Logs** y buscá la línea:

   ```text
   Datos iniciales listos. Clave publica de la tienda: pk_...
   ```

   Copiá la clave `pk_...`. Si no la encontrás, está en el admin: Configuración → Claves de API publicables.
6. Probá:
   - `https://regalos2-api.onrender.com/health` tiene que decir `OK` (la URL exacta está arriba en el servicio).
   - `https://regalos2-api.onrender.com/app` abre el admin: entrás con `ADMIN_EMAIL` y `ADMIN_PASSWORD`.

Lo que no tenés que cargar: `JWT_SECRET` y `COOKIE_SECRET` se generan solos, y la URL del backend, el CORS del admin y el de la tienda (https://regalos2-x3y6.vercel.app) ya están resueltos.

## Paso 3 · Conectar la tienda (Vercel)

1. Vercel → proyecto `regalos2` → **Settings → Environment Variables**. Cargá:

   | Variable | Valor |
   | --- | --- |
   | `NEXT_PUBLIC_MEDUSA_BACKEND_URL` | la URL de Render, sin `/` al final |
   | `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` | la clave `pk_...` del paso 2 |
   | `NEXT_PUBLIC_DEFAULT_REGION` | `ar` |
   | `NEXT_PUBLIC_BASE_URL` | `https://regalos2-x3y6.vercel.app` |

2. **Deployments** → en el último, menú **⋯** → **Redeploy**.
3. Entrá a la tienda: la franja de demo desapareció y ya podés armar una caja, agregar al carrito, ingresar con tu cuenta (o crear una con tu email) y comprar con el **pago de prueba**. El pedido aparece en el admin y en **Entregas**.

## Paso 4 · Que no se duerma (cron-job.org)

Render gratis apaga el servidor después de 15 minutos sin visitas y tarda cerca de un minuto en despertar; mientras tanto la tienda no carga bien. Para evitarlo:

1. https://cron-job.org → registrate gratis → **Create cronjob**.
2. URL: `https://regalos2-api.onrender.com/health` (la tuya).
3. Execution schedule: **cada 10 minutos** → **Create**.

Render da 750 horas gratis por mes, alcanza para tenerlo prendido todo el mes.

## Paso 5 · Fotos que no se borren (Supabase Storage)

Sin esto, las fotos que subas desde el admin se pierden en cada deploy de Render. Las fotos de muestra no tienen ese problema porque las sirve la tienda.

1. Supabase → **Storage** → **New bucket** → nombre `fotos`, tildá **Public bucket** → Create.
2. **Project Settings → Storage → S3 Connection**: copiá el **Endpoint** y la **Region**. Abajo, **New access key** → copiá el *Access key ID* y el *Secret access key*.
3. Render → `regalos2-api` → **Environment** → agregá:

   | Variable | Valor |
   | --- | --- |
   | `S3_BUCKET` | `fotos` |
   | `S3_ENDPOINT` | el Endpoint (termina en `/storage/v1/s3`) |
   | `S3_REGION` | la Region (por ejemplo `us-east-1`) |
   | `S3_ACCESS_KEY_ID` | el Access key ID |
   | `S3_SECRET_ACCESS_KEY` | el Secret access key |
   | `S3_FILE_URL` | `https://<tu-proyecto>.supabase.co/storage/v1/object/public/fotos` |
   | `S3_FORCE_PATH_STYLE` | `true` |
   | `S3_ACL` | `false` |

   `<tu-proyecto>` es el código que aparece en el Endpoint. Render redespliega solo.

## Opcional · Emails y Mercado Pago de prueba

- **Emails (Resend, gratis hasta 3.000 por mes):** creá una cuenta en https://resend.com, generá una API key y cargá en Render `RESEND_API_KEY` y `RESEND_FROM=Regalos <onboarding@resend.dev>`. Sin dominio propio, Resend solo manda a tu propio email: alcanza para probar las confirmaciones de pedido y los recordatorios.
- **Mercado Pago (credenciales de prueba, gratis):** en https://www.mercadopago.com.ar/developers creá una aplicación y copiá el *Access token* de prueba (`TEST-...`). En Render cargá `MERCADOPAGO_ACCESS_TOKEN`. En la aplicación, sección Webhooks, poné `https://regalos2-api.onrender.com/hooks/payment/mercadopago_mercadopago` con el evento Pagos y cargá la clave secreta como `MERCADOPAGO_WEBHOOK_SECRET`. Después, en el admin, agregá Mercado Pago como proveedor de pago de la región Argentina (Configuración → Regiones). Se paga con las tarjetas de prueba de Mercado Pago.

## Opcional · Ingreso con Google

Para que los clientes entren con su cuenta de Google (sin contraseña):

1. https://console.cloud.google.com → creá un proyecto → **APIs y servicios → Pantalla de consentimiento de OAuth** (tipo Externo, completá el nombre y tu email).
2. **Credenciales → Crear credenciales → ID de cliente de OAuth** → tipo *Aplicación web*.
3. En **URIs de redireccionamiento autorizados** poné: `https://regalos2-x3y6.vercel.app/ar/auth/google/callback` (la URL de tu tienda más `/ar/auth/google/callback`).
4. Copiá el *ID de cliente* y el *Secreto* y cargalos en Render como `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET`. Render redespliega solo y aparece el botón **Continuar con Google**.

Es gratis. Mientras la pantalla de consentimiento esté en modo "Prueba", solo pueden entrar los emails que agregues como usuarios de prueba; para abrirlo a todos hay que publicarla desde esa misma pantalla.

## Opcional · Inteligencia artificial (DeepSeek)

Con una clave de IA, la tienda suma tres cosas: el chat de **Chispa** (responde dudas de la tienda y ayuda a elegir, con el catálogo y el stock de ese momento), la **dedicatoria** en el armador de cajas y el **consejo** del asistente de regalos. Sin clave, esos botones no aparecen y todo lo demás funciona igual.

1. Entrá a https://platform.deepseek.com → **API keys** → creá una clave **nueva para este proyecto**. Aunque ya uses otra clave para otro sistema, conviene una aparte: así ves cuánto gasta cada uno y, si alguna se filtra, la revocás sin romper el otro.
2. En Render agregá `DEEPSEEK_API_KEY` con esa clave. La cargás vos en Render: no se comparte por chat ni se sube a GitHub.
3. Render redespliega solo. Probá abrir a Chispa en la tienda y tocar «Preguntarle algo a Chispa».

Opcionales: `DEEPSEEK_MODEL` (por defecto `deepseek-flash`, el más barato; `deepseek-v4-pro` es más capaz) y `AI_MAX_PER_HOUR` (tope de usos por hora entre todos los visitantes, 1000 por defecto). También se puede usar Claude cargando `ANTHROPIC_API_KEY` en lugar de la de DeepSeek.

Costo: según la lista de precios de DeepSeek, `deepseek-flash` cuesta unos 0,15 a 0,30 dólares por millón de tokens (fragmentos de texto) de entrada y 0,60 a 1,20 de salida. Una respuesta del chat o una dedicatoria queda muy por debajo de un centavo. Hay límites por visitante y un tope total por hora.

Privacidad: lo que el cliente escribe en el chat o cuenta para la dedicatoria se envía al servicio de IA para generar la respuesta. Conviene decirlo en la política de privacidad de la tienda.

## Límites gratuitos que tenés que conocer

- **Memoria de Render Free: 512 MB.** Es justo para Medusa. Si en los logs aparece `out of memory` o el servicio se reinicia solo, la salida es Railway (crédito de prueba de unos 5 USD) o pasar Render al plan Starter (7 USD por mes); el `render.yaml` sirve igual.
- **Supabase Free pausa el proyecto** después de 1 semana sin uso (el cron del paso 4 lo mantiene activo; si se pausa, se reactiva con un clic).
- **Velocidad:** el plan gratis es más lento que uno pago; para probar alcanza.
- Esto no reemplaza al despliegue de producción de [despliegue.md](despliegue.md).

## Si algo falla

| Síntoma | Qué revisar |
| --- | --- |
| El build de Render falla | En Logs, la primera línea con `error`. Si dice `out of memory`, ver límites. |
| `/health` no responde | El servicio está arrancando o dormido: esperá un minuto. |
| La tienda sigue mostrando la franja de demo | Falta `NEXT_PUBLIC_MEDUSA_BACKEND_URL` en Vercel o no hiciste Redeploy. |
| La tienda da error al cargar | La clave `pk_...` está mal copiada, o el backend está dormido (paso 4). |
| No podés entrar al admin | Revisá `ADMIN_EMAIL` y `ADMIN_PASSWORD` en Render; el usuario se crea al arrancar. |
