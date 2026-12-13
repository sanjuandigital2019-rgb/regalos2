# Arquitectura

La plataforma usa [Medusa v2](https://docs.medusajs.com) como motor de comercio (catálogo, carrito, pedidos, pagos, stock por ubicación y admin) y suma tres módulos propios con lo que diferencia al negocio. La tienda web es Next.js y habla con la misma API que usarán los paneles y una futura app.

```text
Tienda web (Next.js) ─┐
Admin Medusa (/app) ──┼──► API Medusa ──► PostgreSQL / Redis
Panel Guardianes ─────┘        │
                               ├── Módulos de Medusa: producto, precios, inventario,
                               │   stock locations, carrito, pedidos, pagos, clientes
                               └── Módulos propios: partner, delivery, gifting
```

## Glosario

| Negocio | Código |
| --- | --- |
| Punto aliado | `partner_point` (módulo `partner`), vinculado a una `stock_location` de Medusa |
| Entrega / ficha del Guardián | `delivery` (módulo `delivery`) |
| Guardián | Usuario del admin que coordina entregas (`guardian_user_id`) |
| Franja horaria | `delivery_window` |
| Tarifa de envío | `delivery_rate` + `delivery_rate_surcharge` |
| Tamaño de caja | `gift_box_size` (módulo `gifting`), vinculado a la variante de la caja física |
| Persona importante | `recipient` (módulo `gifting`), vinculada a un `customer` |
| Combo de la Experiencia | `gift_combo` (módulo `gifting`): público, handles de los productos, tamaño y terminación de la caja |
| Fecha importante | `important_date` |

## Modelo de datos propio

### Módulo `partner`: puntos aliados

- `partner_point`: nombre, latitud y longitud, capacidad de preparación por franja, minutos de preparación, contacto, activo.
- `partner_point_opening_hour`: día de la semana (0 = domingo), abre y cierra en hora local. Un día puede tener varios tramos.
- Link `partner_point` ↔ `stock_location`: el stock vive en el módulo de inventario de Medusa, por ubicación. El punto aliado agrega los datos operativos.
- `stock_movement`: historial por punto (ingreso, ajuste, transferencia de salida y de entrada, importación, venta), con la cantidad, el stock resultante, una referencia que agrupa operaciones (una transferencia, una planilla), nota y usuario.
- `stock_threshold`: mínimo y objetivo de reposición por item, general (sin punto) o propio de un punto, que tiene prioridad.

El workflow `create-partner-point` deja un punto listo para operar: crea la stock location, sus datos y horarios, su zona y opción de envío, el link con el proveedor manual y la suma al canal de venta. El seed usa el mismo workflow.

### Operaciones de stock

La lógica es pura y tiene tests (`modules/partner/stock/`); los workflows (`workflows/stock/`) la aplican sobre el inventario de Medusa con compensación si algo falla:

| Operación | Regla |
| --- | --- |
| Ingreso o ajuste | "Fijar" deja la cantidad final; "sumar" suma o resta. Nunca deja el stock por debajo de lo reservado por pedidos. |
| Transferencia | Solo mueve lo disponible (stock menos reservado). Registra salida y entrada con la misma referencia. |
| Planilla | Todo o nada: si una fila tiene un sku o punto inexistente, o se repite al fijar, no se aplica ninguna. |
| Reposición | Lista los items cuyo disponible está bajo el mínimo en un punto activo, con lo que falta para el objetivo. |
| Avisos | Al cruzar el mínimo hacia abajo se crea un aviso en la campana del admin (canal `feed`); un job diario a las 9 deja el resumen. |

### Módulo `delivery`: entregas y tarifas

- `delivery`: estado, punto de retiro, fecha y franja, destinatario, dirección y coordenadas, costo estimado y real, mensajería, link de seguimiento, motivo de problema, Guardián asignado.
- `delivery_event`: historial de cambios de estado.
- `delivery_rate`: base, costo por km, recargo por división, distancia máxima, coeficiente de calle, velocidad promedio, umbral y factor de demanda, redondeo.
- `delivery_rate_surcharge`: factor por día, horario o feriado.
- `delivery_window`: franjas que elige el cliente.
- `delivery_holiday`: feriados.
- Link `order` ↔ `delivery` (uno a muchos: un pedido dividido entre dos puntos tiene dos entregas).

Estados (`modules/delivery/types.ts`):

```text
Programado ┄► Pedido recibido ► Preparando ► Listo para retirar ► Enviado ► Entregado
                    └──────────────┴─────────────┴────────────────┴──► Problema ─► vuelve a su estado
Cualquier estado activo puede pasar a Cancelado.
```

### Módulo `gifting`: cajas, personas y fechas

- `gift_box_size`: código, nombre, máximo de productos, máximo de extras, largo máximo del mensaje. Link a la variante de la caja física, que tiene su propio precio y stock.
- `recipient`: nombre, relación, rango de edad, gustos (etiquetas), presupuesto habitual, notas.
- `important_date`: tipo (cumpleaños, aniversario, otra), día y mes, año opcional, días de anticipación del recordatorio, último año recordado.
- Link `customer` ↔ `recipient` (uno a muchos).

Los productos se clasifican con `metadata.gift_kind` (`product`, `extra`, `card`, `box`) y etiquetas `ocasion:*`, `para:*`, `gusto:*` y `edad:*`. El vocabulario con los nombres legibles está en `modules/gifting/vocabulary.ts`: lo usan el widget del admin y la tienda (por `GET /store/gifting/vocabulary`) para los filtros del catálogo y la sección "Ideal para" del producto.

### Entregas del pedido

Al crearse un pedido, el subscriber `order-placed-delivery` ejecuta el workflow `create-delivery-for-order`: resuelve el punto de retiro por la ubicación de la opción de envío, arma la ficha con `buildDeliveryFromOrder` (items con cajas y mensaje, destinatario, dirección, fecha y franja desde `order.metadata`) y crea la notificación "Pedido nuevo #N" en la campana. Si la fecha es futura queda `scheduled`. `change-delivery-status` valida la transición (`canTransition`, `statusChangeError`), registra el evento y avisa los problemas. API admin: `GET /admin/deliveries`, `GET/POST /admin/deliveries/:id` y `POST /admin/deliveries/:id/status`. La pantalla Entregas del admin las consume. `scripts/crear-entregas-faltantes.ts` completa pedidos anteriores.

## Motor logístico

Código puro, sin acceso a base, en `apps/backend/src/modules/delivery/engine/`, con tests en `__tests__/`.

1. **Descarta puntos** inactivos, fuera del radio, sin capacidad en la franja, o cerrados: el punto tiene que poder preparar el pedido después de abrir y entregarlo a la mensajería antes de cerrar, con tiempo de viaje para llegar dentro de la franja. Si la entrega es para hoy, cuenta desde la hora actual.
2. **Elige el más cercano** entre los que tienen todo el pedido (distancia en línea recta × coeficiente de calle; cuando se integre Google Maps se reemplaza por la distancia real).
3. **Divide entre dos puntos** si ninguno tiene todo y el negocio lo permite: el más cercano aporta lo que puede.
4. **Cotiza:** `(base + km × por km) × factor de franja × factor de demanda`, redondeado hacia arriba, más el recargo por división. Si aplican varios recargos de franja, se toma el mayor.
5. **Sugiere la próxima franja** posible si la pedida no lo es.

El workflow `quote-delivery` (`src/workflows/quote-delivery/`) carga de la base los puntos, el stock disponible (stock menos reservado), la ocupación de las franjas y la tarifa, y corre el motor. Lo expone `POST /store/delivery/quote`.

### Reserva de stock en el punto correcto

Cada punto aliado tiene su propia opción de envío, con el proveedor propio `envio_regalaria` (`src/modules/envio`) y precio calculado. El checkout no elige opciones a mano: `POST /store/carts/:id/delivery` (workflow `set-cart-delivery`) ubica la dirección con Google Maps (`src/lib/geocode.ts`, una vez por dirección), corre el motor sin dividir el pedido y pone la opción del punto elegido con una cotización firmada (`src/lib/delivery-quote-token.ts`): punto, precio, destino, día y franja, con HMAC derivado de `JWT_SECRET`. El proveedor solo acepta métodos con una cotización válida para ese carrito y ese punto, así que nadie puede inventar el precio ni acercar el destino.

Antes de iniciar el pago (`payment-sessions`) se recotiza con el stock, la ocupación y la tarifa del momento; si el precio cambió, responde 409 y el cliente ve el nuevo antes de pagar. Al completar, la cotización tiene que corresponder a la dirección, el día y la franja actuales del carrito.

Medusa reserva el stock en el primer punto que lo tiene. Al crear la ficha de entrega, el workflow `create-delivery-for-order` pasa las reservas al punto que eligió el motor (las borra y las vuelve a crear: en Medusa 2.21 cambiar la ubicación de una reserva no descuenta lo reservado en el punto viejo).

Una caja se arma en un solo punto: el armador exige que algún punto tenga todo su contenido junto, además de la caja.

## Cajas, carrito y pagos

- **Caja armada:** `POST /store/gifting/box/quote` valida y precia con el catálogo y el stock sumado de los puntos activos; `POST /store/carts/:id/gift-box` agrega al carrito la caja física y su contenido, agrupados por `metadata.gift_box_id` (con `gift_box_role` y el mensaje en la tarjeta). El servidor revalida todo: el navegador nunca fija precios. Desde la Experiencia también viaja la terminación elegida (`gift_box_finish`).
- **Experiencia:** `GET /store/gifting/experience` devuelve los productos con datos 3D (`metadata.xp`, validados por `readXp`) con precio y stock, los combos activos que se pueden armar, los tamaños de caja y la tarjeta. La tienda lo trae en el servidor y lo cachea dos minutos; el stock se vuelve a validar al agregar al carrito.
- **Ventas (admin):** `GET /admin/sales?days=7|30|90` arma el reporte con los pedidos reales (`lib/sales-report.ts`); `POST /admin/sales/summary` le pide a la IA un resumen con esos totales, con límite por usuario y el tope general de gasto.
- **Mercado Pago** (`modules/mercadopago`): proveedor de pago con Checkout Pro. La preferencia lleva el id de la sesión de pago como referencia; `authorizePayment` exige un pago aprobado por el monto del pedido; las notificaciones verifican la firma y consultan el pago a la API.
- **Emails** (`modules/resend`, `subscribers/order-placed.ts`): confirmación al crearse el pedido; un fallo del email no afecta al pedido.
- **Precios:** se muestran tal cual se cargan, sin impuestos agregados. La facturación se resuelve fuera de la tienda.

## Decisiones

| Decisión | Motivo |
| --- | --- |
| Medusa v2 y no Shopify, Tiendanube ni desarrollo desde cero | Trae catálogo, carrito, pedidos, stock por ubicación y admin; código abierto y extensible con módulos |
| Monorepo pnpm + Turborepo, a partir del `dtc-starter` oficial | Mantiene backend y tienda alineados en versión y despliegue |
| Motor logístico como funciones puras | Se prueba sin base de datos y se puede reemplazar la distancia por la de una API sin tocar la lógica |
| Fechas y horas locales como texto (`YYYY-MM-DD`, `HH:MM`) en hora de Argentina | Evita errores de zona horaria en franjas y horarios de atención |
| Precios en pesos como unidad mayor (4500 = $4.500) | Es lo que espera Medusa |
| Redis opcional en desarrollo | Si no hay `REDIS_URL`, Medusa usa versiones en memoria; en producción se configura Redis |
