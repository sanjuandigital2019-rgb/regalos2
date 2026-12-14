# Plan: solo Vercel y Supabase

Decisión del 13/12/2026: la plataforma deja Medusa, Render, Upstash y Cloudflare R2. Queda **una sola app Next.js en Vercel** (tienda, panel de administración, API y tareas programadas) y **Supabase** (PostgreSQL y fotos en Storage). Servicios externos que se mantienen: Mercado Pago, Resend, Google Maps (y Google para ingresar) y la IA (DeepSeek).

Rama de trabajo: `vercel-supabase` (sale de `produccion`).

## Arquitectura

```text
Navegador ──► Next.js en Vercel ──┬──► Supabase Postgres (Drizzle, conexión del servidor)
                                  ├──► Supabase Storage (fotos, bucket público "productos")
                                  ├──► Mercado Pago (Checkout Pro + webhook)
                                  ├──► Resend (emails)
                                  ├──► Google Maps Geocoding
                                  └──► DeepSeek (IA)
Vercel Cron ──► /api/cron/* (con CRON_SECRET)
```

- **Todo en `apps/storefront`.** El código del servidor vive en `src/server/` (nunca se importa desde un componente de cliente: cada archivo empieza con `import "server-only"`).
- **Base:** Drizzle ORM con el driver `postgres`. Esquema en `src/server/db/schema.ts`; migraciones SQL generadas en `apps/storefront/drizzle/` y aplicadas por `scripts/migrate.mjs`, que corre en el build de Vercel solo en producción. Todas las tablas tienen RLS activado sin políticas: aunque alguien prenda la Data API de Supabase, no se puede leer nada.
- **Sesiones propias** (clientes y equipo): contraseña con scrypt, sesión en la tabla `session` (se guarda el hash del token), cookie httpOnly, Secure y SameSite=Lax. Ingreso con Google por OAuth con PKCE. Se eligió esto y no Supabase Auth para probar todo en local con un Postgres común y no depender del SMTP de Supabase.
- **Roles del equipo:** `admin` (todo) y `guardian` (solo Entregas), como hoy.
- **Pago:** al pagar se crea el pedido `pending_payment`, con stock reservado en el punto elegido y vencimiento a los 30 minutos. El webhook de Mercado Pago (firma verificada y pago consultado a la API) lo pasa a `paid`, crea la entrega y manda el email. Las reservas vencidas se liberan al crear cualquier pedido nuevo y en el cron diario.
- **Tareas programadas** (Vercel Cron, una vez por día a las 7 de Argentina, que es lo que permite el plan gratis): `/api/cron/diario` consulta pagos pendientes, vence pedidos, pasa a la cola los regalos del día, manda agradecimientos y recordatorios, deja el resumen de reposición y limpia sesiones. Además, los regalos del día pasan a la cola al abrir Entregas y los pedidos vencidos se liberan al comprar, así que nada depende de que el cron corra seguido.
- **Límites de la IA:** contadores en la tabla `rate_counter` (antes en Redis).
- **Fotos:** Supabase Storage por su API REST con la service role key (solo en el servidor). En desarrollo, sin Supabase, se guardan en `apps/storefront/.uploads` y se sirven por `/api/fotos/...`.

## Fases

| Fase | Contenido | Estado |
| --- | --- | --- |
| A | Base: esquema Drizzle, migraciones, RLS, conexión, seed (Argentina, puntos, catálogo, cajas, combos, tarifas, feriados) | Hecha |
| B | Lógica pura portada del backend con sus tests (motor de envíos, cajas, stock, experiencia, IA, ventas, códigos de regalo, recordatorios, plantillas de email) | Hecha |
| C | Sesiones: registro, ingreso, salida, Google, recuperar contraseña, roles del equipo | Hecha |
| D | Tienda: catálogo, búsqueda y filtros, producto, carrito, cajas, Experiencia, cuenta, personas, regalo por QR, IA | Hecha |
| E | Checkout: dirección, cotización firmada, pedido, Mercado Pago, webhook, emails, entrega | Hecha |
| F | Panel `/admin`: productos y fotos, pedidos y devoluciones, clientes, entregas, puntos, stock, envíos, cajas, combos, ventas, equipo, ayuda | Hecha |
| G | Crons, límites, salud (`/api/ready`), cabeceras, revisión de seguridad | Hecha |
| H | Borrar `apps/backend` y Medusa, docs, manuales, `vercel.json`, guía de variables | Hecha |
