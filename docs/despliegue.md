# Despliegue: cómo se publica y cómo se usa

**Es una plataforma web, no una app para descargar.** La v1 son tres pantallas dentro del mismo sistema, todas en el navegador:

| Quién | Qué usa | Dónde |
| --- | --- | --- |
| Clientes | La tienda web (responsive, pensada primero para el celular) | `tienda.tudominio.com` |
| Administración | El panel de Medusa con las secciones propias (productos, puntos, stock, pedidos) | `api.tudominio.com/app` |
| Guardianes | La sección **Entregas** del mismo panel, pensada para el celular | `api.tudominio.com/app/entregas` |

Por qué web y no APK en esta etapa: es un solo desarrollo que anda en cualquier celular y computadora, no depende de la aprobación de Google o Apple, y cada cambio llega a todos al instante. Los Guardianes pueden abrir el panel y usar "Agregar a la pantalla de inicio" del navegador para tenerlo como un ícono. Una app nativa (APK e iOS) queda para la fase 2: se construye sobre la misma API, sin rehacer nada.

## Arquitectura de producción

```text
Clientes ──► Tienda (Next.js) ──┐
                                ├──► API + Admin (Medusa) ──► PostgreSQL
Administración y Guardianes ────┘            │ ▲
                                             │ └── Redis (eventos, tareas, bloqueos)
                                             ├──► Bucket S3 / R2 (fotos)
                                             ├──► Mercado Pago (cobros y avisos)
                                             └──► Resend (emails)
```

## Dónde publicar cada pieza

| Pieza | Opción recomendada | Alternativa | Costo aprox. por mes (USD) |
| --- | --- | --- | --- |
| Tienda (`apps/storefront`) | Vercel | Railway o Render | 0–20 |
| API y admin (`apps/backend`) | Railway | Render, Fly.io o un VPS | 10–40 |
| PostgreSQL | Base administrada (Railway, Neon o Supabase) | La de tu hosting | 10–30 |
| Redis | Upstash o el de Railway | — | 0–15 |
| Fotos | Cloudflare R2 (S3 compatible) | AWS S3 | 0–5 |
| Dominio y DNS | Cloudflare | — | ~1 |
| Emails | Resend | — | 0–20 |

Son valores aproximados de listas públicas; se confirman al contratar. Sumados dan entre 20 y 130 por mes al arrancar.

## Pasos para el primer despliegue

Es la parte que todavía no se ejecutó en un servidor real: se validó en local y en CI (build, migraciones y tests), así que el primer despliegue puede pedir algún ajuste.

1. **Cuentas a nombre del negocio:** GitHub, Vercel, Railway, Cloudflare (dominio y R2), Mercado Pago y Resend.
2. **Base de datos y Redis:** crearlos y copiar `DATABASE_URL` y `REDIS_URL`.
3. **Backend en Railway:**
   - Raíz del servicio: `apps/backend`.
   - Build: `pnpm install && pnpm run build`.
   - Antes de arrancar (cada deploy): `pnpm exec medusa db:migrate`.
   - Arranque: `pnpm exec medusa start`.
   - Variables (ver tabla de abajo). **La primera vez** cargar `SEED_SAMPLE_DATA=false` para que no se creen los productos y puntos de muestra.
4. **Primer usuario:** desde la consola del servicio, `pnpm exec medusa user -e tu@email.com -p <contraseña>`.
5. **Tienda en Vercel:** raíz `apps/storefront`, con `NEXT_PUBLIC_MEDUSA_BACKEND_URL`, `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` (la clave que imprime la migración o que se ve en el admin), `NEXT_PUBLIC_DEFAULT_REGION=ar` y `NEXT_PUBLIC_BASE_URL`.
6. **Dominios:** `tienda.` a Vercel y `api.` a Railway, y cargar esas URLs en los CORS del backend.
7. **Mercado Pago:** access token de producción, y en "Webhooks" la URL `https://api.tudominio.com/hooks/payment/mercadopago_mercadopago` con el evento Pagos; copiar la clave secreta. Agregar Mercado Pago como proveedor de pago de la región Argentina (Configuración → Regiones).
8. **Cargar el negocio desde el admin:** puntos aliados, productos con fotos, stock, tamaños de caja y tarifas de envío.
9. **Prueba real:** una compra de punta a punta con un monto chico, y devolverla.

## Variables del backend

| Variable | Qué es |
| --- | --- |
| `DATABASE_URL`, `REDIS_URL` | Base de datos y Redis |
| `JWT_SECRET`, `COOKIE_SECRET` | Claves largas y al azar (no las de ejemplo) |
| `STORE_CORS`, `ADMIN_CORS`, `AUTH_CORS` | URL de la tienda y del panel |
| `BACKEND_URL`, `STOREFRONT_URL` | URLs públicas, para las notificaciones y el regreso del pago |
| `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET` | Cobros |
| `RESEND_API_KEY`, `RESEND_FROM` | Emails de confirmación |
| `S3_BUCKET`, `S3_FILE_URL`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_ENDPOINT`, `S3_REGION`, `S3_ACL` | Fotos. **Obligatorio en producción:** sin esto las fotos se guardan en el disco del servidor y se pierden en cada deploy. |
| `SEED_SAMPLE_DATA` | `false` la primera vez para no cargar datos de muestra |

## Cómo trabaja un Guardián

1. Entra al panel desde el celular (`api.tudominio.com/app`) con su usuario y abre **Entregas**.
2. Le llega un aviso en la campana por cada pedido nuevo, con el punto de retiro. La lista se actualiza sola cada 30 segundos.
3. Abre la ficha: ve qué preparar (cajas con su contenido y el mensaje de la tarjeta), dónde retirar, a dónde llevar (con mapa y llamada con un toque) y las instrucciones.
4. Toca **Tomar entrega** y avanza con un botón por paso: preparar, listo para retirar, enviado (pide la mensajería, el link de seguimiento y el costo real) y entregado.
5. Si algo sale mal toca **Hubo un problema** y cuenta qué pasó; avisa a los demás y, al resolverlo, vuelve al paso en que estaba.

Cada usuario del panel es un Guardián o un administrador; hoy los dos ven todo. Separar permisos (que el Guardián solo vea Entregas) queda como mejora.
