# Plan de producción

13 de diciembre de 2026. Plan para llevar RegalarIA de prototipo a producción, en fases que se ejecutan en orden. Cada fase termina con el código probado (tests, lint, tipos y build) y un commit propio.

## Decisiones tomadas

| Tema | Decisión |
| --- | --- |
| Experiencia (`/experiencia`, `/mi-regalaria`) | Se conecta al backend real: catálogo, ingreso, pago y fechas desde Medusa. Se eliminan `/panel` (falso), `/demo`, el modo demo y todo lo que se guarda en el navegador. |
| Zona de entrega | Buenos Aires (CABA), con la tarifa y el motor logístico del backend. El Guardián coordina la mensajería a mano y carga el seguimiento. |
| Guardianes | Solo ven y operan Entregas. Productos, precios, stock, clientes y configuración quedan para administradores. |
| Reglas de venta | Se mantienen: cuenta obligatoria para pagar y mínimo de $10.000 para productos sueltos. |

## Forma de trabajo

- Todo se desarrolla y se prueba en local (Docker con PostgreSQL y Redis) y en CI antes de llegar a producción.
- Ningún cambio en la base de producción, ningún deploy y ningún pago real sin confirmación explícita.
- Cada cambio de modelo lleva su migración nueva; no se editan migraciones existentes.

## Fase 0: base de trabajo confiable

1. Instalar dependencias, levantar Docker, migrar y correr los tests del backend para partir de un estado verde.
2. Tienda: sacar `ignoreBuildErrors` e `ignoreDuringBuilds`, corregir los errores de tipos y de lint que aparezcan, y sumar typecheck y lint de la tienda a CI.
3. Quitar restos del starter que no se usan: Stripe, PayPal, iDEAL y Bancontact, el selector de país e idioma y el CTA de Medusa.

## Fase 1: seguridad

1. **Arranque seguro:** en producción el backend no arranca sin `JWT_SECRET`, `COOKIE_SECRET`, `DATABASE_URL`, `REDIS_URL`, `STORE_CORS` y `STOREFRONT_URL`. Se elimina el `"supersecret"` de respaldo del QR y se agrega `GIFT_CODE_SECRET` aparte, así rotar la sesión no invalida los QR impresos.
2. **Roles:** rol `admin` o `guardian` en el usuario del panel. Un middleware en `/admin/*` deja al Guardián solo en entregas, su perfil, las notificaciones y la autenticación. El panel oculta el resto del menú. Alta de Guardianes por invitación desde el admin.
3. **IA:** se elimina `/api/chispa` de la tienda: todo pasa por el backend. Límites guardados en Redis (no en memoria), por IP real con proxy de confianza y por cliente con sesión. Tope diario de gasto configurable. El análisis de ventas con IA pasa al admin, solo para administradores.
4. **Mercado Pago:** `MERCADOPAGO_WEBHOOK_SECRET` obligatorio en producción. Una notificación sin firma válida se rechaza.
5. **Tienda:** sin modo demo. Si falta la URL del backend o la clave pública, el build falla. Encabezados de seguridad: CSP, HSTS, X-Frame-Options y Referrer-Policy.
6. **Validación en el servidor de la fecha y la franja de entrega:** no se aceptan fechas pasadas, más allá del límite de días, franjas inexistentes ni franjas sin capacidad. Se valida al guardar el carrito y otra vez al completar la compra.

**Estado (13/12/2026): hecha**, en la rama `produccion`. Notas:

- El backend tampoco arranca en producción sin Mercado Pago real (no `TEST-`), la firma del webhook, el bucket de fotos ni claves de 32 caracteres o más.
- El pago de prueba se rechaza en producción al elegirlo y otra vez al completar la compra.
- Los roles se cambian en la pantalla **Equipo** del panel. Quien no tiene rol es administrador, siempre queda al menos uno y nadie se quita el rol a sí mismo. El menú de Medusa no se puede ocultar: si un Guardián entra a otra sección, ve un aviso de que no tiene permiso.
- La tienda firma la IP de cada visitante con `STOREFRONT_SHARED_SECRET` (la misma clave en tienda y backend).
- El análisis de ventas con IA del `/panel` falso queda apagado. Se rehace en el admin con ventas reales en la Fase 4, cuando se borra el panel.
- Los mapas de `/demo` cargan Leaflet desde unpkg, que la CSP bloquea. `/demo` se borra en la Fase 4.

## Fase 2: datos y administración

1. **Admin para lo que hoy solo carga el seed:** tarifas y recargos, franjas, feriados y tamaños de caja, con API y pantallas.
2. **Feriados 2027** cargados por un script de datos: hoy terminan el 01/01/2027.
3. **Personas y fechas:** endpoint y pantalla para editar, no solo crear y borrar.
4. **Entregas:**
   - Se guardan las coordenadas del destino.
   - Una tarea diaria pasa de "Programado" a "Pedido recibido" las entregas del día.
   - Los conteos se resuelven en una sola consulta.
   - La búsqueda se aplica antes de paginar.
5. **Tareas programadas paginadas:** recordatorios y agradecimientos procesan por lotes, para que no carguen todos los clientes en memoria.

**Estado (13/12/2026): hecha**, en la rama `produccion`. Notas:

- Pantallas nuevas en el panel: **Envíos** (tarifa, recargos, franjas, feriados) y **Cajas**. Solo una tarifa está activa; para cambiarla se activa otra, y la activa no se borra.
- Feriados 2027 por el script `seed-holidays-2027`, que corre una vez con las migraciones. El 20/11/2027 cae sábado y su traslado todavía no tiene decreto: si cambia, se mueve desde Envíos.
- Las coordenadas del destino se toman de `metadata.delivery_coordinates` del pedido. Las va a completar el checkout en la Fase 3; con ellas se calcula la distancia desde el punto.
- La tarea que pasa los programados a "Pedido recibido" corre cada 30 minutos, así se pone al día aunque el servidor haya estado apagado.

## Fase 3: logística real en el checkout

1. **Proveedor de envío propio:** el checkout muestra una sola opción, "Envío a domicilio", con el precio que calcula el motor (distancia, franja, demanda y feriados), en lugar del precio fijo de 3.900.
2. **Dirección a coordenadas:** geocodificación en el backend al guardar la dirección del carrito. Si no se encuentra, se pide corregirla antes de pagar.
3. **El motor elige el punto y Medusa reserva el stock ahí.** Para el lanzamiento no se divide el pedido entre dos puntos: si ningún punto tiene todo, se ofrece la próxima franja posible.
4. **El stock de una caja se valida por punto,** no sumando todos los puntos.
5. **El precio de envío se recotiza al completar la compra:** si cambió, se avisa al cliente antes de cobrar.

**Estado (13/12/2026): hecha**, en la rama `produccion`. Notas:

- Geocodificación con Google Maps (decisión del dueño), solo desde el servidor. Falta crear la clave en Google Cloud y cargarla como `GOOGLE_MAPS_API_KEY` en Render (ver Fase 5). Sin ella el checkout avisa que no puede calcular el envío.
- Se rechazan las direcciones que Google ubica solo de forma aproximada (sin altura exacta).
- La recotización se hace al iniciar el pago y no al completar: con Mercado Pago el cliente ya pagó cuando se completa, y ahí no se puede cambiar el precio. Al completar se controla que la cotización corresponda a la dirección, el día y la franja del carrito.
- Sin día ni franja elegidos, se cotiza la primera entrega posible y la ficha queda programada para ese día y franja.
- Se quitó el aviso de "envío gratis desde $X": dependía de opciones con precio fijo.
- La base local ya pasó sus 3 opciones de envío al cálculo del motor (script `seed-envio-shipping-options`). En producción corre solo con `db:migrate`.

## Fase 4: Experiencia conectada al backend

1. **Catálogo:** los regalos, combos y cajas salen de Medusa. Los combos son productos o colecciones con metadata. La forma 3D, el público y el texto corto se cargan desde el widget de datos de regalo del admin.
2. **Ingreso real** con email o Google (Medusa), el mismo de la tienda.
3. **Compra real:** la caja armada se agrega al carrito con `/store/carts/:id/gift-box`, con la carta como mensaje, y se paga con Mercado Pago. Fecha y franja reales.
4. **Mi RegalarIA:** fechas y personas desde `/store/customers/me/recipients`. Pedidos y seguimiento desde los pedidos reales.
5. **Fotos de productos:** se cargan desde el admin al bucket S3/R2.
6. **Se eliminan:** `/panel`, `/demo`, `lib/demo`, `modules/demo`, los datos de ventas inventados y todo el `localStorage`, salvo preferencias inofensivas como el sonido.
7. **Una sola navegación coherente** entre la Experiencia y la tienda (catálogo, carrito y cuenta compartidos).

**Estado (13/12/2026): hecha**, en la rama `produccion`. Notas:

- Los combos son una tabla propia (`gift_combo`, en el módulo de regalos) y se editan en el admin, en **Combos**. La forma 3D, los colores y el público de cada producto se cargan en sus **Datos de regalo** (metadata `xp`).
- La tienda lee todo de `GET /store/gifting/experience`: regalos con precio, foto y stock, combos que hoy se pueden armar, tamaños de caja y la tarjeta. Un combo con algún producto sin stock no se muestra.
- La caja armada se agrega al carrito real con su terminación (ciruela o marfil) y la dedicatoria en la tarjeta. El día, la franja, el envío y el pago siguen en el checkout de la tienda. La caja se cobra con el precio de su producto: si los dueños la quieren incluida, se pone en 0.
- El largo de la dedicatoria sale del tamaño de caja (por defecto 300 letras, contando "Para" y la firma).
- El script `seed-experience-catalog` pasó a Medusa los 17 regalos y los 10 combos que estaban escritos en la tienda. No pisa lo que ya está cargado, y solo crea los combos cuyos productos existen. En la base local creó 1 combo, porque los otros usan productos que no están en el catálogo de muestra.
- Se quitó el mensaje de voz de la carta: no hay dónde guardarlo. El QR real es el de `/regalo/[código]`, que se imprime al preparar la entrega.
- Se borraron `/panel`, `/demo`, `/experiencia/abrir`, `modules/demo` y los datos guardados en el navegador. Mi RegalarIA lleva a la sección Personas de la cuenta.
- Nueva pantalla **Ventas** en el admin, con pedidos reales y un resumen con IA solo para administradores.

## Fase 5: integraciones y entorno de producción

1. Mercado Pago con credenciales del negocio: webhook, cuotas, devolución y prueba punta a punta.
2. Resend con dominio verificado: SPF, DKIM y DMARC.
3. Google OAuth con las URLs del dominio final.
4. Bucket S3/R2 para fotos, Redis administrado y PostgreSQL con backups diarios.
5. Hosting del backend sin suspensión: el plan gratis de Render se duerme y no sirve para producción.
6. Registro de errores y monitoreo: logs, alertas y uptime.

**Estado (13/12/2026): hecha la parte de código y configuración**, en la rama `produccion`. Falta lo que solo pueden hacer los dueños: crear las cuentas a nombre del negocio, cargar las claves y apuntar el dominio. Todo está en [produccion.md](produccion.md). Notas:

- `render.yaml` pasa al plan **Starter** (pago, ~7 USD/mes) y pide todas las variables de producción: Redis, Mercado Pago, Resend, R2, Google y la clave compartida con la tienda. `SEED_SAMPLE_DATA` queda en `false`. Render cobra recién cuando se aplique el blueprint desde `main`.
- El backend no arranca en producción sin `RESEND_API_KEY` y `RESEND_FROM`, ni con `SEED_SAMPLE_DATA` distinto de `false` (se suman a lo que ya exigía).
- Nuevo `GET /ready` para el monitor de disponibilidad: prueba la base y Redis y responde 503 si alguna falla. `/health` sigue siendo el chequeo de Render.
- La tienda ya no pide permiso de micrófono: se quitó el audio de la carta.
- Mercado Pago ya tenía el webhook con firma verificada, las cuotas configurables y las devoluciones. Falta la prueba de punta a punta con la cuenta real (Fase 6).

## Fase 6: calidad y lanzamiento

1. Tests de lo nuevo (unitarios y de integración) y una prueba de punta a punta de la compra en la tienda.
2. Revisión de seguridad final de todo el código y de las dependencias.
3. Lista de lanzamiento:
   - `SEED_SAMPLE_DATA=false`.
   - Primer administrador.
   - Carga de puntos, productos, stock, tarifas y franjas reales.
   - Compra real con monto chico y su devolución.
4. Actualizar el README, la arquitectura y los manuales.

**Estado (13/12/2026): hecha la parte de código**, en la rama `produccion`. Lo que queda depende de las cuentas reales del negocio. Notas:

- **Pruebas:** 213 unitarias y 12 de integración. Una de ellas hace la compra completa contra la API: carrito, envío cotizado, pago, pedido, ficha de entrega hasta entregado y la venta en el reporte. La compra en el navegador queda para cuando esté la clave de Google Maps: sin ella el checkout no puede calcular el envío.
- **Dependencias:** se actualizó Next a 15.5.29, y zod y react-router a sus parches, y se fijaron versiones corregidas de las dependencias internas de Medusa y Next. Quedan 2 avisos altos en `@graphql-tools/utils` 10, que solo usa la herramienta de Medusa que genera tipos en desarrollo: no corre en el servidor ni recibe datos de visitantes.
- **Seguridad:** no hay claves en el repositorio ni en su historia. Las fotos subidas se limitan en tamaño (antes de leerlas) y en tipo (por el contenido real): no se pueden subir SVG ni HTML que ejecuten código en el dominio del panel.
- **Fotos de productos:** listas para subir desde el admin. En desarrollo quedan en el disco, y en producción en R2. Probado: subir, asignar como miniatura y verla en la Experiencia.
- **Manuales:** el manual del sistema, el de despliegue, el de Alejandro y la ayuda del panel salen de nuevo de `docs/manuales/fuente`, con el estado actual.
- **Lista de lanzamiento:** sección 11 de [produccion.md](produccion.md).

## Dudas que hacen falta antes de cada fase

| Fase | Duda |
| --- | --- |
| 4 | Se quitó el audio de la carta. ¿Se quiere de vuelta? Si se quiere, se sube al bucket y el QR lo reproduce. |
| 4 | ¿Cuáles son los combos reales? Se cargan en el admin, en Combos. |
| 4 | ¿La caja se cobra aparte o va incluida? Hoy se cobra el precio de su producto; para incluirla se pone en 0. |
| 3 | Geocodificación: ¿Google Maps (con costo, más precisa) o Nominatim (gratis, con límites)? |
| 5 | Se propone Render Starter, Supabase o Neon con backups, Upstash y Cloudflare. ¿Se aprueba? ¿Cuál es el dominio final? |
| 5 | ¿Quién tiene las cuentas de Mercado Pago, Resend, Google y el bucket a nombre del negocio? |
