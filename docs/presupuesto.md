# Presupuesto — Plataforma Asistente de Regalos

9 de octubre de 2026

> Versión en línea, con los diagramas de arquitectura, plan de hitos y estados del pedido:
> https://claude.ai/code/artifact/c62ce749-f75b-4ac1-b187-aa8d564bf6dc

## Resumen ejecutivo

Proponemos construir la versión 1 de la plataforma en **12 semanas**, en **6 hitos quincenales**, por **USD 31.000** a precio cerrado. El precio incluye la tienda, las cajas personalizadas, el asistente de regalos, las fechas y recordatorios, el inventario distribuido por puntos aliados, el motor de envíos y el panel de Guardianes.

Qué tiene el negocio funcionando al final de los 3 meses:

- Una web pensada primero para celular, con tres caminos de entrada: "Necesito un regalo ya", "Soy nuevo y quiero ayuda" y "Quiero explorar".
- Compra sin registro con pago online, y cuenta opcional con personas, fechas, favoritos, historial y recordatorios.
- Stock por punto aliado y un motor que elige desde dónde despachar y cotiza el envío según distancia, día, horario y demanda.
- Un panel de Guardianes para coordinar cada entrega, con estados y seguimiento para el cliente, y un panel administrativo completo.
- Código propio del cliente, sin licencias, preparado para sumar APIs de logística, app móvil e inteligencia artificial sin rehacer la base.

Cada dos semanas se entrega algo funcionando en un entorno de prueba; el cliente lo revisa, lo aprueba y recién ahí se paga ese hito. Los envíos arrancan semi-manuales, con un Guardián que coordina la mensajería, pero los datos y estados quedan listos para automatizarlos.

## Arquitectura y tecnologías

Recomendamos un desarrollo a medida sobre un motor de comercio de código abierto, **Medusa.js**, en lugar de una tienda en Shopify o Tiendanube, y en lugar de programar todo desde cero.

```
 Tienda web      Panel admin      Panel Guardianes      App móvil (fase 2)
     │                │                  │                      ┊
     ▼                ▼                  ▼                      ▼
 ┌──────────────── API única · Medusa.js (Node.js + TypeScript) ────────────────┐
 │  Base Medusa:   Catálogo y precios · Carrito y pedidos · Stock por punto ·   │
 │                 Usuarios y roles                                             │
 │  A medida:      Motor logístico · Cajas personalizadas ·                     │
 │                 Asistente de regalos · Personas y fechas                     │
 └──────────────────────────────────────────────────────────────────────────────┘
     │                                         │
     ▼                                         ▼
 Datos y tareas:                          Servicios externos:
 PostgreSQL · Redis · Imágenes            Mercado Pago · Google Maps · Email
                                          (fase 2: APIs de mensajerías, WhatsApp e IA)
```

La tienda, los paneles y una futura app usan la misma API; los módulos a medida son los que diferencian al negocio.

Por qué este camino híbrido:

- **Frente a Shopify o Tiendanube:** resuelven bien un catálogo simple, pero el stock por punto con asignación por distancia y horario, el armador de cajas, el panel de Guardianes y las personas con fechas exigirían varias apps pagas que no se integran entre sí, con costos mensuales y límites para crecer.
- **Frente a programar todo desde cero:** Medusa ya trae catálogo, carrito, pedidos, promociones, stock por ubicación y panel de administración probados, así que el presupuesto se concentra en lo que diferencia al negocio.
- **A futuro:** todo vive detrás de una API, entonces sumar una app, una mensajería o un motor de IA es agregar un módulo, no rehacer la plataforma. No hay licencias ni comisión por venta de la plataforma.

| Capa | Tecnología | Por qué |
| --- | --- | --- |
| Tienda web | Next.js (React) y Tailwind CSS | Carga rápida, buen posicionamiento en Google, pensada para celular |
| Motor de comercio y API | Medusa.js v2 (Node.js y TypeScript) | Catálogo, carrito, pedidos, stock por ubicación y admin ya resueltos; código abierto |
| Base de datos | PostgreSQL y Redis | Estándar de la industria; colas para recordatorios y alertas |
| Pagos | Mercado Pago | El medio de pago más usado en Argentina |
| Mapas | Google Maps Platform | Direcciones validadas y distancias reales |
| Notificaciones | Email transaccional; WhatsApp en fase 2 | Recordatorios y avisos de estado |
| Infraestructura | Vercel, Railway o Render, Cloudflare y Sentry | Costo inicial bajo, escala según el uso, sin servidores propios que mantener |

## Alcance de la versión 1

La versión 1 cubre todo el recorrido Encontrar → elegir → preparar → entregar → recordar, con 12 módulos. La columna Hito indica cuándo se entrega cada uno (ver plan de trabajo).

| Módulo | Qué incluye | Hito |
| --- | --- | --- |
| Experiencia de inicio | Home con los 3 caminos; diseño responsive, primero para celular | H1 (diseño) y H5 |
| Catálogo | Productos, categorías, etiquetas (ocasión, destinatario, gustos, edad), filtros por precio, ocasión y disponibilidad, buscador | H2 |
| Cajas de regalo | Cajas prediseñadas; armador con tamaño (S, M, L con cantidad máxima de productos), productos, extras, tarjeta y mensaje; precio automático; validación de stock, límites y precio final | H3 |
| Carrito y pago | Carrito, compra como invitado, Mercado Pago (tarjetas y dinero en cuenta), cupones de descuento, emails de confirmación | H3 |
| Cuentas de usuario | Registro opcional (email o Google), historial de compras, favoritos, repetir un regalo anterior | H3 y H5 |
| Personas y fechas | Personas guardadas (nombre, relación, gustos, presupuesto habitual), cumpleaños y aniversarios, recordatorios por email con sugerencias, regalos programados para fechas futuras | H5 |
| Asistente de regalos | Cuestionario guiado (para quién, relación, edad, gustos, presupuesto, ocasión) con recomendaciones por reglas y etiquetas; modo urgente que muestra solo lo que llega hoy | H5 |
| Inventario distribuido | Puntos aliados (dirección, mapa, horarios, capacidad de preparación), stock por punto, movimientos, transferencias entre puntos, reposición, alertas de stock bajo | H2 |
| Logística | Motor de asignación de punto, cotizador de envío configurable, franjas horarias, entregas programadas, reserva de stock, seguimiento del pedido | H4 |
| Panel de Guardianes | Alertas de pedido nuevo, ficha de entrega, carga de mensajería usada, costo real y link de seguimiento, cambio de estado, registro de problemas | H4 |
| Panel administrativo | Productos, imágenes, precios, stock, puntos aliados, pedidos, clientes, fechas guardadas, roles (administrador y Guardián), reporte básico de ventas | H2 a H6 |
| Lanzamiento | Pruebas de punta a punta, SEO básico, analítica (Google Analytics y Meta Pixel), capacitación, manuales, puesta en producción | H6 |

Queda fuera de esta versión, y se cotiza aparte cuando el negocio lo necesite: app móvil nativa, integración automática con APIs de mensajerías, recomendaciones con IA, facturación electrónica, WhatsApp automatizado y un portal propio para los puntos aliados.

## Plan de trabajo por hitos

El proyecto avanza en 6 hitos de 2 semanas; cada uno cierra con una demo en el entorno de prueba y se aprueba antes de pasar al siguiente.

```
                                         S1  S2  S3  S4  S5  S6  S7  S8  S9  S10 S11 S12
H1 · Diseño y base técnica               ███████◆
H2 · Catálogo, stock por punto y admin           ███████◆
H3 · Carrito, cajas y pagos                              ███████◆
H4 · Motor logístico y Guardianes                                ███████◆
H5 · Asistente, personas y fechas                                        ███████◆
H6 · Pruebas y lanzamiento                                                       ███████◆ Lanzamiento
◆ = demo y aprobación del hito, que libera su pago
```

La logística se construye en dos tramos: el inventario por punto en H2 y el motor de envíos con el panel de Guardianes en H4.

### H1 · Descubrimiento, diseño y base técnica (semanas 1–2)

- **Entregables:** relevamiento con el equipo del negocio; mapa de los flujos de compra y entrega; prototipo navegable en Figma de las pantallas clave (inicio, asistente, armador de cajas, checkout, panel de Guardianes); modelo de datos; entornos de prueba y producción configurados; repositorio a nombre del cliente.
- **Se aprueba cuando:** el cliente recorre el prototipo completo y valida el diseño, con 2 rondas de ajustes incluidas.

### H2 · Catálogo, inventario por punto y panel admin (semanas 3–4)

- **Entregables:** alta de productos con imágenes, categorías, etiquetas y precios; alta de puntos aliados con mapa, horarios y capacidad; stock por punto con movimientos, transferencias, reposición y alertas; importación por planilla; catálogo público "Quiero explorar" con filtros.
- **Se aprueba cuando:** el cliente carga productos y puntos reales y los ve en la tienda de prueba con el stock correcto en cada punto.

### H3 · Carrito, cajas personalizadas y pagos (semanas 5–6)

- **Entregables:** carrito; compra como invitado; cajas prediseñadas; armador de cajas con tamaño, productos, extras, tarjeta y mensaje; validación de stock, límites y precio final; cobro con Mercado Pago; cuenta opcional; emails de confirmación.
- **Se aprueba cuando:** se compra y paga en modo prueba una caja armada, y el sistema bloquea combinaciones sin stock o que exceden el tamaño.

### H4 · Motor logístico y panel de Guardianes (semanas 7–8)

- **Entregables:** dirección con autocompletado y validación; elección de franja horaria o de fecha futura; motor de asignación de punto; cotizador de envío con tarifas configurables; reserva y descuento de stock; panel de Guardianes con alertas, ficha y estados; página de seguimiento para el cliente.
- **Se aprueba cuando:** un pedido de prueba se asigna al punto correcto, muestra el envío estimado antes de pagar, llega como alerta al Guardián y recorre todos los estados con aviso al cliente.

### H5 · Asistente de regalos, personas y fechas (semanas 9–10)

- **Entregables:** inicio con los 3 caminos; "Necesito un regalo ya", que muestra solo productos con stock en un punto abierto y entrega en el día, ordenados por presupuesto y tiempo; asistente guiado con recomendaciones; personas, fechas importantes y preferencias; recordatorios por email con sugerencias; favoritos, historial y repetir regalo; vista de fechas guardadas en el admin.
- **Se aprueba cuando:** el asistente devuelve sugerencias coherentes en 10 casos de prueba acordados con el cliente y un recordatorio de prueba llega en la fecha configurada.

### H6 · Pruebas, capacitación y lanzamiento (semanas 11–12)

- **Entregables:** pruebas de punta a punta y correcciones; ajustes de velocidad y seguridad; SEO básico y analítica; textos legales cargados; 2 capacitaciones grabadas (administradores y Guardianes); manuales de uso; puesta en producción con dominio propio.
- **Se aprueba cuando:** la plataforma está en producción y procesa un pedido real de punta a punta; desde ese día corren los 60 días de garantía.

## Logística: inventario distribuido y entregas

El envío se resuelve en dos partes: un motor que elige el punto aliado y cotiza mientras el cliente compra, y un panel donde el Guardián coordina la entrega real.

### Motor de asignación de punto

1. El cliente ingresa la dirección, con autocompletado de Google Maps, y elige "lo antes posible", una franja horaria o una fecha futura.
2. El sistema descarta los puntos cerrados en esa franja, sin capacidad de preparación libre o sin stock de todos los productos del pedido, incluidos los de la caja.
3. Entre los que quedan, elige el más cercano a la dirección de entrega.
   - Si ningún punto tiene todo, ofrece la próxima franja con stock completo o, si el negocio lo habilita, dividir el pedido entre dos puntos con recargo.
4. Cotiza el envío y muestra costo y horario estimados antes de pagar.
5. Al iniciar el pago reserva el stock por 15 minutos; con el pago aprobado lo descuenta de ese punto y crea la ficha para el Guardián, que puede cambiar el punto si hace falta.

### Costo de envío

```
Envío = (base + km × tarifa por km) × factor de franja × factor de demanda
```

Los kilómetros se miden por calle con Google Maps, y todos los valores los ajusta el administrador sin programar. El factor de franja sube en domingos, feriados o de noche; el factor de demanda sube cuando una franja supera el 80% de su capacidad. Ejemplo ilustrativo: base 1.500 + 6 km × 400 = 3.900 pesos; un domingo con factor 1,3 da 5.070 pesos.

### Panel de Guardianes

```
[Programado (opcional)]  regalo pagado con fecha futura, en agenda
        ┊ en la fecha elegida
        ▼
[Pedido recibido]        pago aprobado; alerta al Guardián con la ficha   ┐
        ▼                                                                 │
[Preparando]             el punto aliado arma la caja y la tarjeta        │ en cualquier paso
        ▼                                                                 ├──► [Problema]
[Listo para retirar]     el Guardián pide la mensajería y carga el costo  │    dirección errónea, sin stock,
        ▼                                                                 │    destinatario ausente o demora;
[Enviado]                el cliente recibe el link de seguimiento         ┘    resuelto, vuelve a su estado
        ▼
[Entregado]              confirmación al cliente; el pedido se cierra
```

Cada ficha muestra número de pedido, productos (con el contenido de la caja y el mensaje de la tarjeta), punto de retiro y su horario, dirección y franja de entrega, instrucciones especiales, contacto del destinatario y costo de envío estimado. El Guardián recibe la alerta por email y notificación en el navegador, carga la mensajería elegida, el costo real y el link de seguimiento, y cambia el estado.

El panel compara el costo estimado con el real de cada pedido; con esos datos se ajustan las tarifas y se negocia con las mensajerías cuando haya volumen.

### Preparado para automatizar

Cada mensajería se conecta como un adaptador con tres funciones: cotizar, crear el envío y consultar su estado. En la fase 2 se suma el adaptador de la mensajería elegida y el Guardián pasa de coordinar cada envío a supervisar las excepciones.

## Presupuesto de desarrollo

La inversión total es de **USD 31.000**, precio cerrado por el alcance descrito, más impuestos si corresponden. Equivale a 1.240 horas de un equipo de 5 personas, con una tarifa promedio de USD 25 por hora. La logística (inventario por punto en H2 y motor de envíos con Guardianes en H4) suma 460 horas, el 37% del proyecto.

| Hito | Semanas | Horas | Valor (USD) | Pago al aprobar (USD) |
| --- | --- | --- | --- | --- |
| H1 · Descubrimiento, diseño y base técnica | 1–2 | 170 | 4.250 | 3.400 |
| H2 · Catálogo, inventario por punto y panel admin | 3–4 | 210 | 5.250 | 4.200 |
| H3 · Carrito, cajas personalizadas y pagos | 5–6 | 230 | 5.750 | 4.600 |
| H4 · Motor logístico y panel de Guardianes | 7–8 | 250 | 6.250 | 5.000 |
| H5 · Asistente de regalos, personas y fechas | 9–10 | 210 | 5.250 | 4.200 |
| H6 · Pruebas, capacitación y lanzamiento | 11–12 | 170 | 4.250 | 3.400 |
| **Total** | **12** | **1.240** | **31.000** | **24.800** |

**Forma de pago:** anticipo del 20% (USD 6.200) al firmar. Después, cada hito se paga al aprobarse por el 80% de su valor (última columna). Anticipo más pagos por hito suman USD 31.000. Se puede abonar en dólares o en pesos al tipo de cambio que se acuerde en el contrato.

**Equipo asignado:**

| Rol | Dedicación | Horas |
| --- | --- | --- |
| Líder técnico y desarrollador full-stack senior | Completa | 480 |
| Desarrollador full-stack | Completa | 480 |
| Diseñador UX/UI | 30% | 140 |
| QA (pruebas) | 20% | 90 |
| Gestión de proyecto y análisis funcional | 10% | 50 |

Cualquier cambio fuera del alcance se cotiza a USD 25 por hora y se hace solo con aprobación escrita previa.

## Costos mensuales y mantenimiento

Operar la plataforma cuesta entre **USD 60 y 200 por mes** en servicios a nombre del cliente, más la comisión de Mercado Pago por cada venta. Son valores aproximados de listas públicas que crecen con el volumen; se confirman al contratar cada servicio.

| Servicio | Para qué | USD por mes (aprox.) |
| --- | --- | --- |
| Vercel | Alojamiento de la tienda web | 20 |
| Railway o Render | Servidor de la API, tareas programadas y recordatorios | 25–60 |
| PostgreSQL y Redis administrados | Base de datos y colas de tareas | 15–40 |
| Cloudinary o AWS S3 | Imágenes de productos | 0–25 |
| Google Maps Platform | Autocompletar direcciones y calcular distancias | 0–30 |
| Resend o Brevo | Emails de pedidos y recordatorios | 0–20 |
| Dominio, Cloudflare y Sentry | Dominio, seguridad y monitoreo de errores | 2–5 |
| Mercado Pago | Cobros online | Comisión por venta, sin costo fijo |

El mantenimiento es opcional y empieza al terminar la garantía de 60 días. Las horas no usadas en el mes no se acumulan.

| Plan | Horas por mes | Incluye | USD por mes |
| --- | --- | --- | --- |
| Básico | 10 | Monitoreo, copias de seguridad, actualizaciones de seguridad, corrección de errores, soporte por email en 48 h hábiles | 300 |
| Evolución | 30 | Todo lo del Básico, mejoras y funciones chicas, reunión mensual de métricas, soporte en 24 h hábiles | 800 |
| Crecimiento | 70 | Todo lo de Evolución, desarrollo de la fase 2 (APIs de mensajerías, WhatsApp, IA) con el mismo equipo | 1.700 |

Recomendamos el plan Evolución durante los primeros 6 meses: es cuando aparecen los ajustes que piden los clientes reales.

## Supuestos, responsabilidades y fase 2

El precio y el plazo se sostienen si se cumplen estos supuestos; si alguno cambia, se revisa antes de seguir.

**Supuestos**

- Una ciudad de operación al inicio, hasta 10 puntos aliados y hasta 500 productos para las pruebas (el sistema no tiene un límite técnico en esos números).
- Tienda en español y en pesos argentinos, con Mercado Pago como medio de cobro.
- El costo de envío es una estimación con tarifas que define el negocio; la contratación real de la mensajería la hace el Guardián.
- Dos rondas de ajustes de diseño sobre las pantallas clave.
- El catálogo se carga con una planilla de importación; el equipo carga hasta 30 productos de ejemplo.

**Lo que aporta el cliente**

- Marca (logo, colores), fotos y textos de los productos.
- Datos de cada punto aliado: dirección, horarios, capacidad diaria de preparación y stock inicial.
- Tabla de tarifas de envío: costo base, costo por kilómetro y recargos por día u horario.
- Cuentas a su nombre: dominio, Mercado Pago, Google y servicios de alojamiento (el equipo las configura).
- Textos legales (términos y política de privacidad); la plataforma incluye el consentimiento y la baja de datos que pide la ley de protección de datos personales.
- Un referente que apruebe cada hito en hasta 3 días hábiles; las demoras en aprobar corren el cronograma.

**Fase 2, una vez validado el negocio** (no incluida; orden sugerido)

1. Recordatorios y avisos de estado por WhatsApp.
2. Integración con la API de una mensajería: cotización real y despacho automático, sin coordinación manual.
3. Portal para puntos aliados, donde cada comercio marca sus pedidos como preparados.
4. Recomendaciones con IA a partir de los gustos guardados y el historial de compras.
5. App móvil que usa la misma API de la web.
6. Facturación electrónica integrada y expansión a otras ciudades.

## Condiciones comerciales

El código es del cliente desde el primer día y la plataforma tiene 60 días de garantía después del lanzamiento.

- **Precio cerrado** para el alcance de este documento; los cambios se cotizan a USD 25 por hora y se aprueban por escrito antes de hacerse.
- **Garantía:** 60 días desde el lanzamiento, con corrección sin costo de cualquier error de lo entregado.
- **Propiedad:** código fuente, diseños y datos pertenecen al cliente; el repositorio y las cuentas de servicios están a su nombre desde el inicio.
- **Confidencialidad:** acuerdo de confidencialidad mutuo al firmar.
- **Seguimiento:** reunión semanal de 30 minutos, demo al cierre de cada hito, tablero de tareas visible para el cliente y canal de chat compartido.
- **Inicio:** dentro de los 5 días hábiles posteriores a la firma y el anticipo.
- **Validez de la oferta:** 30 días, hasta el 8 de noviembre de 2026.
