# RegalarIA — plataforma asistente de regalos

Tienda online con lógica de asistente: ayuda a encontrar, armar, programar y entregar regalos desde una red de puntos aliados que guardan stock de la empresa.

- **Presupuesto y plan por hitos:** [docs/presupuesto.md](docs/presupuesto.md)
- **Arquitectura y modelo de datos:** [docs/arquitectura.md](docs/arquitectura.md)
- **Puesta en producción paso a paso (cuentas, claves, DNS y monitoreo):** [docs/produccion.md](docs/produccion.md)
- **Despliegue (web, no APK) y operación:** [docs/despliegue.md](docs/despliegue.md)
- **Probar gratis (Supabase + Render + Vercel):** [docs/prueba-gratis.md](docs/prueba-gratis.md)
- **Manuales** (HTML, se abren en el navegador y en el celular): [del sistema](docs/manuales/manual-sistema.html), [de pruebas](docs/manuales/manual-pruebas.html) y [de despliegue](docs/manuales/manual-despliegue.html). Se generan con `python3 docs/manuales/fuente/build.py <carpeta>`; el panel de administración trae el manual del sistema en la sección Ayuda.

## Estado

| Hito | Contenido | Estado |
| --- | --- | --- |
| H1 · Base técnica | Monorepo, backend Medusa, tienda Next.js, modelo de datos, datos de Argentina, CI | Hecho (falta el prototipo de diseño en Figma) |
| H2 · Catálogo, stock por punto y admin | Puntos aliados con mapa y horarios, stock por punto con movimientos, transferencias, planilla y reposición, datos de regalo por producto, catálogo con filtros de regalo | Hecho |
| H3 · Carrito, cajas y pagos | Armador de cajas, carrito agrupado, checkout y cuenta en español, Mercado Pago, emails de confirmación | Hecho, falta probar Mercado Pago y Resend con credenciales reales |
| H4 · Motor logístico y Guardianes | Asignación de punto, cotizador, panel de entregas | Parcial: motor, cotizador, pantalla Entregas y fecha/franja en el checkout listos; falta conectar Todo Envío y el seguimiento para el cliente |
| H5 · Asistente, personas y fechas | Home de 3 caminos, asistente, "Necesito un regalo ya", personas y fechas con recordatorios por email | Hecho; los emails salen cuando se conecta Resend |
| H6 · Pruebas y lanzamiento | QA, capacitación, producción | Pendiente |

## Estructura

```text
apps/
  backend/      Medusa v2 (Node.js + TypeScript): API, admin en /app, módulos a medida
  storefront/   Next.js 15: tienda web
docs/           Presupuesto y arquitectura
```

## Requisitos

- Node.js 22.22 o superior y pnpm 10 (`corepack enable` lo instala)
- PostgreSQL 16 y Redis 7 (con Docker: `docker compose up -d`)

## Levantar el proyecto en local

```bash
# 1. Servicios
docker compose up -d

# 2. Dependencias
pnpm install

# 3. Backend: variables, migraciones y datos iniciales de Argentina
cp apps/backend/.env.template apps/backend/.env
cd apps/backend
pnpm exec medusa db:migrate          # crea tablas y carga los datos iniciales (una sola vez)
pnpm exec medusa user -e admin@regalos.local -p <contraseña>
cd ../..

# 4. Tienda: copiar la clave pública que imprime la migración
cp apps/storefront/.env.template apps/storefront/.env.local
#    y completar NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY

# 5. Todo junto
pnpm run dev
```

### En Windows, sin Docker

La base de desarrollo es un PostgreSQL propio del proyecto en el puerto 5440, con sus datos fuera del repositorio (`..\regalos2-dev-db`). Redis no hace falta en desarrollo. Antes de trabajar:

```powershell
powershell -File scripts/dev-db.ps1 start
```

`apps/backend/.env`, `apps/backend/.env.test` y `apps/storefront/.env.local` ya apuntan a esa base; no se suben al repositorio.

- Tienda: http://localhost:8000
- Admin: http://localhost:9000/app
- API: http://localhost:9000

La clave pública también se ve en el admin, en Configuración → Claves de API publicables.

## Panel de administración

Además de lo que trae Medusa (productos, pedidos, clientes, precios), el admin suma:

| Sección | Para qué |
| --- | --- |
| **Puntos aliados** | Alta y edición de puntos con mapa, horarios por día, capacidad por franja y tiempo de preparación. Al crear un punto queda listo para despachar. Para dar de baja se desactiva. |
| **Stock por punto** | Matriz de stock disponible por producto y punto, con alertas en rojo. Ingresos y ajustes, transferencias entre puntos, importación de planilla (y descarga del stock actual), mínimo y objetivo de reposición. Pestañas de Reposición y Movimientos. |
| **Datos de regalo** (en cada producto) | Tipo (producto, extra, tarjeta o caja) y etiquetas de ocasión, para quién, gustos y edad que usan los filtros de la tienda y el asistente. También la forma, los colores, el lugar que ocupa y el público para la caja en 3D de la Experiencia. |
| **Combos** | Regalos armados que la Experiencia y el inicio ofrecen por público: productos, caja, terminación y etiqueta. El precio es la suma de lo que lleva; si algo no tiene stock, el combo no se muestra. |
| **Ventas** | Facturado, pedidos y ticket promedio de los últimos 7, 30 o 90 días, por día y por producto, con los pedidos reales. Un botón pide a la IA un resumen corto (solo administradores, con límite de uso). |
| **Fotos de productos** | Se suben en cada producto (Media). Solo JPG, PNG, WebP o AVIF de hasta 8 MB; se revisa el contenido real. En producción van al bucket de R2 (ver [docs/produccion.md](docs/produccion.md)). |
| **Campana de avisos** | Avisa cuando un producto baja del mínimo en un punto y deja un resumen diario de reposición a las 9. |
| **Entregas** (Guardianes) | Cada pedido genera una ficha y un aviso en la campana. Pestañas por estado, ficha con qué preparar, mapa y llamada, tomar/soltar, avanzar paso a paso, reportar problemas, mensajería, seguimiento y costo real. Pensada para el celular. Para pedidos anteriores: `pnpm exec medusa exec ./src/scripts/crear-entregas-faltantes.ts`. |

El admin de Medusa viene en inglés y se puede pasar a español desde Settings → Profile → Language; las secciones propias ya están en español.

### Planilla de stock

Columnas `sku`, `punto` (el nombre como figura en Puntos aliados), `cantidad` y opcionalmente `modo` (`fijar` o `sumar`). Acepta el formato de Excel en español (separado por `;`). Si alguna fila tiene un error no se aplica ninguna y se informa la línea.

```csv
sku;punto;cantidad;modo
CHOCO-PREMIUM;Punto Centro;10;fijar
VINO-MALBEC;Punto Sur;6;sumar
```

## Asistente, personas y fechas

- **Asistente** (`/asistente`): para quién, ocasión, gustos y presupuesto. Ordena por coincidencia de etiquetas, solo con stock y dentro del presupuesto.
- **Necesito un regalo ya** (`/regalo-ya`): productos con stock ahora, por precio, con tope de presupuesto.
- **Personas y fechas** (Mi cuenta → Personas y fechas): cada cliente guarda a quienes quiere con su cumpleaños o aniversario. Un job diario (9 h de Argentina) manda el email de aviso con la anticipación elegida; necesita `RESEND_API_KEY`. Cada fecha se avisa una sola vez por año.
- **Fecha, franja e instrucciones**: se eligen en el paso Entrega del checkout y pasan a la ficha del Guardián.

## Compra, pagos y emails

Un cliente puede comprar como invitado: arma una caja en `/armar-caja` (o suma productos sueltos), completa dirección, elige el envío y paga. Las cajas se ven agrupadas en el carrito, con el mensaje de la tarjeta, y se quitan enteras.

Sin credenciales, el pago es el "Pago de prueba" de Medusa. Para cobrar de verdad:

| Servicio | Variables (`apps/backend/.env`) | Qué hace |
| --- | --- | --- |
| Mercado Pago | `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET`, `BACKEND_URL`, `STOREFRONT_URL` | El cliente paga en Mercado Pago y vuelve a la tienda; el pedido se confirma al volver o por la notificación. Con un token `TEST-…` usa el entorno de prueba. |
| Resend | `RESEND_API_KEY`, `RESEND_FROM` | Email de confirmación de cada pedido, con el mensaje de la tarjeta. |

Pasos de Mercado Pago: crear la aplicación, copiar el access token, cargar en "Webhooks" la URL `BACKEND_URL/hooks/payment/mercadopago_mercadopago` (evento Pagos) y copiar la clave secreta que muestra. Después, volver a correr el seed o agregar `Mercado Pago` como proveedor de pago de la región Argentina desde el admin (Configuración → Regiones).

## Datos iniciales

`apps/backend/src/migration-scripts/initial-data-seed.ts` carga, una sola vez:

- Región Argentina en pesos. Los precios se muestran tal cual se cargan, sin impuestos agregados.
- Puntos aliados Centro, Norte y Sur con horarios, capacidad y el stock del ejemplo del presupuesto (Chocolate Premium: 10, 5 y 0).
- Tarifa de envío de CABA con recargos de domingo, noche y feriado; franjas de mañana, tarde y noche.
- Tamaños de caja (chica, mediana y grande) y un catálogo de muestra en [`data/catalogo-muestra.json`](apps/backend/src/migration-scripts/data/catalogo-muestra.json).

Los precios son ilustrativos.

## Probar el cotizador de envíos

```bash
curl -X POST http://localhost:9000/store/delivery/quote \
  -H "x-publishable-api-key: <clave pública>" \
  -H "content-type: application/json" \
  -d '{
    "items": [{ "variant_id": "<id de variante>", "quantity": 3 }],
    "destination": { "latitude": -34.5889, "longitude": -58.4306 },
    "date": "2026-10-13",
    "window": { "starts_at": "14:00", "ends_at": "17:00" },
    "allow_split": true
  }'
```

Devuelve el punto elegido, el tramo en que la mensajería puede retirar, el costo con su desglose y, si la franja no es posible, la próxima disponible. Las franjas configuradas están en `GET /store/delivery/windows`.

## Comandos

| Comando | Qué hace |
| --- | --- |
| `pnpm run dev` | Backend y tienda en modo desarrollo |
| `cd apps/backend && pnpm run test:unit` | Tests unitarios: motor logístico, estados, cajas, stock y planillas |
| `cd apps/backend && DB_USERNAME=postgres DB_PASSWORD=postgres pnpm run test:integration:http` | Tests de la API contra una base temporal: puntos, stock y cotización |
| `cd apps/backend && pnpm run typecheck` | Tipos del backend y del admin |
| `cd apps/backend && pnpm run lint` | Lint con las reglas de Medusa |
| `cd apps/backend && pnpm exec medusa db:generate <módulo>` | Genera la migración después de cambiar un modelo |
| `pnpm run build` | Build de producción de backend y tienda |

GitHub Actions corre lint, tests unitarios y de integración, migraciones con datos iniciales, builds y tipos en cada push.

## Pendientes conocidos

- Mercado Pago y Resend están probados con la API simulada, no con credenciales reales: hace falta una prueba con la cuenta del negocio antes de lanzar.
- El checkout ubica la dirección con la Geocoding API de Google Maps (`GOOGLE_MAPS_API_KEY`, obligatoria en producción). El mapa del admin y su búsqueda de direcciones siguen con OpenStreetMap y Nominatim.
- Los movimientos de venta (stock que sale con cada pedido) se registran en el historial desde H4, cuando el Guardián despacha.
