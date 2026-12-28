# Arquitectura

RegalarIA es **una sola aplicación Next.js** (`apps/storefront`) que se publica en Vercel: la tienda, el panel del equipo en `/admin`, la API interna, el webhook de Mercado Pago y las tareas programadas. Los datos viven en **Supabase** (PostgreSQL y Storage para las fotos).

```text
Navegador ──► Next.js en Vercel ──┬──► Supabase Postgres (Drizzle)
                                  ├──► Supabase Storage (bucket público "productos")
                                  ├──► Mercado Pago (Checkout Pro + webhook)
                                  ├──► Resend (emails)
                                  ├──► Georef (direcciones; Google Maps es opcional) y Google para ingresar
                                  └──► DeepSeek (IA)
Vercel Cron ──► /api/cron/diario (con CRON_SECRET)
```

## Dónde está cada cosa

| Carpeta | Qué tiene |
| --- | --- |
| `src/app/[countryCode]/` | Páginas de la tienda (`/ar/...`) |
| `src/app/admin/` | Panel del equipo: ingreso, entregas, pedidos, productos, stock, puntos, envíos, cajas, ventas, equipo |
| `src/app/api/` | Webhook de Mercado Pago, vuelta del pago, búsqueda, cron, `/api/ready`, fotos en desarrollo |
| `src/lib/data/` | Acciones del servidor que usa la tienda |
| `src/server/` | Todo el código de servidor (nunca se importa desde un componente de cliente) |
| `src/server/db/` | Esquema Drizzle y conexión |
| `src/server/domain/` | Lógica pura con tests: motor de envíos, estados de entrega, cajas, stock, recordatorios, emails |
| `src/server/checkout/` | Cotización, pedido, reserva de stock, Mercado Pago |
| `src/server/admin/` | Lógica del panel |
| `src/server/jobs.ts` | Tareas programadas |
| `drizzle/` | Migraciones SQL (la `0001_rls` activa RLS en todas las tablas) |

## Glosario

| Negocio | Tabla |
| --- | --- |
| Punto aliado | `partner_point` + `partner_point_opening_hour` |
| Stock de un punto | `stock_level` (cantidad y reservado), `stock_movement`, `stock_threshold` |
| Reserva de un pedido | `stock_reservation` |
| Entrega / ficha del Guardián | `delivery` + `delivery_event` |
| Tarifa de envío | `delivery_rate` + `delivery_rate_surcharge`, `delivery_window`, `delivery_holiday` |
| Tamaño de caja | `gift_box_size` (apunta a la variante de la caja física) |
| Combo | `gift_combo` |
| Persona y fecha importante | `recipient`, `important_date` |
| Equipo | `staff_user` (`admin` o `guardian`) |
| Avisos de la campana | `notification` |

## Compra de punta a punta

1. El cliente carga la dirección; se ubica con Georef (o con Google Maps si hay clave y responde) una vez por dirección.
2. El **motor logístico** (`domain/delivery-engine`, código puro) elige el punto más cercano con todo el pedido, abierto y con capacidad en la franja, y cotiza: `(base + km × por km) × factor de franja × factor de demanda`, redondeado. La cotización queda firmada en el carrito.
3. Al pagar se recotiza; si cambió, se avisa antes de cobrar. Se crea el pedido `pending_payment`, se **reserva el stock** en el punto elegido y vence a los 30 minutos.
4. Mercado Pago avisa por webhook (firma verificada y pago consultado a su API). El pedido pasa a `paid`, se crea la entrega (`scheduled` si es para otro día), un aviso en la campana y el email de confirmación. Un pago que llega tarde vuelve a reservar o, si no hay stock, se devuelve solo.
5. El Guardián avanza la entrega. Al marcarla **Enviada** se descuenta del stock lo reservado; si se cancela antes, se libera. Al **Entregar** se avisa al comprador.

Estados de una entrega:

```text
Programado ► Pedido recibido ► Preparando ► Listo para retirar ► Enviado ► Entregado
Cualquier estado activo puede pasar a Problema (y volver a donde estaba) o a Cancelado.
```

## Decisiones

| Decisión | Motivo |
| --- | --- |
| Una sola app en Vercel + Supabase, sin Medusa | Menos servicios, menos costo y nada que se duerma |
| Sesiones propias (scrypt, cookie httpOnly) y no Supabase Auth | Se prueba todo con un Postgres común; no depende del SMTP de Supabase |
| RLS activado sin políticas y Data API apagada | La base solo se usa desde el servidor; nadie puede leerla desde afuera |
| Motor logístico como funciones puras | Se prueba sin base y se cambia sin tocar el resto |
| Fechas y horas locales como texto (`YYYY-MM-DD`, `HH:MM`) en hora de Argentina | Evita errores de zona horaria |
| Precios en pesos enteros (4500 = $4.500) | Sin decimales ni conversiones |
| Un cron diario y tareas que también corren cuando hacen falta | Funciona en el plan gratis de Vercel |
