// Generado desde docs/manuales (no editar a mano)
export type HelpStatus = "ok" | "conectar" | "pend"
export type HelpSection = { id: string, title: string, intro: string, items: { title: string, text: string, status: HelpStatus }[] }

export const HELP_SECTIONS: HelpSection[] = [
  {
    "id": "resumen",
    "title": "Qué es RegalarIA",
    "intro": "Una tienda web de regalos con entrega desde una red de puntos aliados que guardan el stock de la empresa. El cliente arma o elige un regalo, paga, el sistema decide qué punto lo prepara y un Guardián lo lleva hasta la puerta.",
    "items": [
      {
        "title": "Tres pantallas en un solo sistema",
        "text": "La tienda (clientes), el panel de administración y la sección Entregas del panel (Guardianes, pensada para el celular). Todo corre en el navegador: no hay app para descargar.",
        "status": "ok"
      },
      {
        "title": "Cómo está hecho",
        "text": "Backend Medusa v2 (Node 22) con tres módulos propios: puntos aliados, entregas y regalos. Tienda en Next.js 15. Base PostgreSQL. Redis y almacenamiento de fotos S3 o R2 son opcionales en desarrollo y obligatorios en producción.",
        "status": "ok"
      },
      {
        "title": "Calidad",
        "text": "Más de 200 pruebas unitarias, 11 pruebas de integración que recorren la API contra una base temporal (incluida una compra completa hasta la entrega), y un CI en GitHub que corre lint, pruebas, migraciones con datos iniciales, builds y chequeo de tipos en cada cambio.",
        "status": "ok"
      }
    ]
  },
  {
    "id": "tienda",
    "title": "La tienda (lo que ve el cliente)",
    "intro": "Todo en español de Argentina, con precios en pesos sin centavos y sin impuestos agregados.",
    "items": [
      {
        "title": "Inicio",
        "text": "Presentación de la marca y tres caminos: Necesito un regalo ya, Soy nuevo y quiero ayuda, y Quiero explorar.",
        "status": "ok"
      },
      {
        "title": "Catálogo con filtros",
        "text": "Búsqueda y filtros por ocasión, para quién, gustos, edad, categoría y precio, con orden por relevancia, novedad, precio y nombre. Los filtros salen del vocabulario de etiquetas que se carga en cada producto.",
        "status": "ok"
      },
      {
        "title": "Ficha de producto",
        "text": "Fotos, descripción, precio, agregar al carrito y la sección Ideal para (ocasión, para quién y gustos).",
        "status": "ok"
      },
      {
        "title": "Armador de cajas",
        "text": "El cliente elige el tamaño (chica, mediana o grande), los productos, los extras (por ejemplo un globo) y escribe el mensaje de la tarjeta. Cada tamaño tiene su máximo de productos, de extras y de largo del mensaje. El servidor vuelve a validar todo y calcula el precio con el catálogo y el stock reales: el navegador nunca fija precios.",
        "status": "ok"
      },
      {
        "title": "Experiencia (armá tu regalo)",
        "text": "El cliente elige un combo por público o arma la caja a su gusto, escribe la dedicatoria (a mano o con ayuda de la IA) y mira cómo se arma la caja en 3D. Los regalos, combos, precios y stock salen del panel. Al final la caja va al carrito con su color y la dedicatoria en la tarjeta, y el pago sigue en el checkout.",
        "status": "ok"
      },
      {
        "title": "Carrito",
        "text": "Las cajas se ven agrupadas con su contenido y el mensaje, y se quitan enteras. Los productos sueltos se editan normalmente.",
        "status": "ok"
      },
      {
        "title": "Checkout",
        "text": "Dirección, entrega, envío, pago y revisión. Se puede mirar y armar el carrito sin cuenta; para pagar hay que ingresar (con Google cuando está activo). Los productos de menos de $10.000 solo se venden dentro de una caja. En Entrega el cliente elige el día, la franja horaria (mañana, tarde o noche) y deja instrucciones para quien entrega; todo eso pasa al pedido y a la ficha del Guardián.",
        "status": "ok"
      },
      {
        "title": "Costo de envío",
        "text": "Lo calcula el motor en el paso de Entrega: ubica la dirección con Google Maps, elige el local más cercano que tiene todo el pedido junto y cotiza según la distancia, la franja, los feriados y la demanda (Envíos > Tarifas). Si el día o la franja no se pueden, la tienda ofrece la próxima entrega posible. Justo antes de cobrar se vuelve a cotizar: si el precio cambió, el cliente lo ve antes de pagar. El stock queda reservado en ese local.",
        "status": "ok"
      },
      {
        "title": "Pago de prueba",
        "text": "Sin credenciales, la tienda usa el pago de prueba de Medusa para poder probar el recorrido completo.",
        "status": "ok"
      },
      {
        "title": "Pago con Mercado Pago",
        "text": "Checkout Pro: el cliente paga en Mercado Pago y vuelve a la tienda; el pedido se confirma al volver o por el aviso automático (con firma verificada). Solo acepta un pago aprobado por el monto exacto. Está programado y probado con una simulación; falta conectar la cuenta real.",
        "status": "conectar"
      },
      {
        "title": "Confirmación del pedido",
        "text": "Pantalla de confirmación con el resumen y email de confirmación con el mensaje de la tarjeta. El email sale cuando se conecta Resend.",
        "status": "conectar"
      },
      {
        "title": "Cuenta del cliente",
        "text": "Registro, ingreso, perfil, direcciones y pedidos.",
        "status": "ok"
      },
      {
        "title": "Personas y fechas",
        "text": "En Mi cuenta, el cliente guarda a las personas que quiere (nombre, quién es, gustos) con una fecha: cumpleaños, aniversario u otra. Elige con cuánta anticipación quiere el aviso (3, 7 o 14 días). Desde la lista puede editar a cada persona y su fecha. Solo el dueño ve, edita y borra lo suyo.",
        "status": "ok"
      },
      {
        "title": "Recordatorios por email",
        "text": "Todos los días a las 9 (hora de Argentina) el sistema avisa de las fechas que se acercan, con un acceso a las sugerencias. Cada fecha se avisa una sola vez por año, y si el email falla no se marca como avisada. Necesita Resend conectado.",
        "status": "conectar"
      },
      {
        "title": "Asistente de regalos",
        "text": "Pregunta para quién es, la ocasión, los gustos y el presupuesto. Ordena por coincidencias de etiquetas, solo con stock y dentro del presupuesto. No usa inteligencia artificial: es un puntaje por coincidencias, simple y predecible.",
        "status": "ok"
      },
      {
        "title": "Necesito un regalo ya",
        "text": "Lista lo que tiene stock ahora, del más barato al más caro, con tope de presupuesto. La franja de entrega se elige al pagar.",
        "status": "ok"
      },
      {
        "title": "Seguimiento para el cliente",
        "text": "Una página para ver el estado del pedido y avisos por email en cada cambio.",
        "status": "pend"
      },
      {
        "title": "Favoritos",
        "text": "Guardar productos para después.",
        "status": "pend"
      }
    ]
  },
  {
    "id": "admin",
    "title": "El panel de administración",
    "intro": "Está en /app del backend. Además de lo que trae Medusa (productos, pedidos, clientes y precios) suma estas secciones propias, todas en español.",
    "items": [
      {
        "title": "Productos, pedidos y clientes",
        "text": "Alta y edición de productos con fotos y precios, lista de pedidos y de clientes. Es el panel estándar de Medusa; se puede pasar a español desde Settings, Profile, Language.",
        "status": "ok"
      },
      {
        "title": "Datos de regalo (en cada producto)",
        "text": "Tipo (producto, extra, tarjeta o caja) y etiquetas de ocasión, para quién, gustos y edad. Esas etiquetas alimentan los filtros del catálogo y el asistente.",
        "status": "ok"
      },
      {
        "title": "Puntos aliados",
        "text": "Alta y edición con mapa (clic o búsqueda de dirección), horarios por día con varios tramos, capacidad de preparación por franja, minutos de preparación, contacto y estado. Al crear un punto queda listo para despachar: se crean su ubicación de stock, su zona y su opción de envío. Para dar de baja se desactiva.",
        "status": "ok"
      },
      {
        "title": "Stock por punto",
        "text": "Matriz de stock disponible por producto y punto con alertas en rojo. Ingreso y ajuste (fijar o sumar), transferencias entre puntos (solo mueve lo disponible), importación por planilla, mínimo y objetivo de reposición, y pestañas de Reposición y Movimientos con todo el historial.",
        "status": "ok"
      },
      {
        "title": "Planilla de stock",
        "text": "Columnas sku, punto, cantidad y opcionalmente modo (fijar o sumar). Acepta el formato de Excel en español (separado por punto y coma). Es todo o nada: si una fila tiene error no se aplica ninguna y se informa la línea. Se puede descargar el stock actual como base.",
        "status": "ok"
      },
      {
        "title": "Entregas (para Guardianes)",
        "text": "Cada pedido genera una ficha. Pestañas por estado con contadores, actualización automática cada 30 segundos, y en cada ficha: qué preparar (cajas con su contenido y el mensaje), dónde retirar, a dónde llevar con mapa y llamada con un toque, e instrucciones. El Guardián toma o suelta la entrega, avanza paso a paso, reporta problemas, carga la mensajería, el link de seguimiento y el costo real, y puede cancelar. Queda todo el historial.",
        "status": "ok"
      },
      {
        "title": "Campana de avisos",
        "text": "Avisa de pedido nuevo para preparar, de problemas en entregas y de productos que bajan del mínimo. Además deja un resumen diario de reposición a las 9.",
        "status": "ok"
      },
      {
        "title": "Ayuda",
        "text": "Este manual, dentro del panel.",
        "status": "ok"
      },
      {
        "title": "Tamaños de caja",
        "text": "En Cajas: código, nombre, cuántos productos y extras entran, largo de la tarjeta y qué producto de tipo caja se cobra (define precio y stock). Se pueden pausar o borrar; los pedidos hechos no cambian.",
        "status": "ok"
      },
      {
        "title": "Combos de la Experiencia",
        "text": "En Combos: nombre, público, productos, tamaño y terminación de la caja, y una etiqueta opcional. Solo se pueden elegir productos con forma y público cargados en sus Datos de regalo. Si a un producto le falta stock, el combo deja de mostrarse solo.",
        "status": "ok"
      },
      {
        "title": "Ventas",
        "text": "En Ventas: lo facturado, los pedidos y el ticket promedio de los últimos 7, 30 o 90 días, por día y por producto, sin los cancelados. El botón Resumen con IA escribe un análisis corto con esos totales (nunca con datos de clientes).",
        "status": "ok"
      },
      {
        "title": "Tarifas, franjas y feriados",
        "text": "En Envíos: la tarifa que cotiza (base, por km, distancia máxima, demanda), sus recargos por día, horario o feriado, las franjas que elige el cliente y los feriados. Solo una tarifa está activa; para cambiarla se activa otra. Los feriados nacionales de 2027 ya están cargados; el 20 de noviembre se ajusta si el decreto lo traslada.",
        "status": "ok"
      },
      {
        "title": "Permisos separados para el Guardián",
        "text": "En Equipo se elige el rol de cada usuario. El Guardián solo puede usar Entregas: el resto del panel le responde que no tiene permiso. Siempre queda al menos un administrador.",
        "status": "ok"
      }
    ]
  },
  {
    "id": "logistica",
    "title": "Logística",
    "intro": "El motor es código puro, sin acceso a la base, con pruebas propias. Lo usa el endpoint de cotización.",
    "items": [
      {
        "title": "Qué punto despacha",
        "text": "Descarta los puntos inactivos, fuera del radio, sin capacidad en la franja o cerrados (tiene que alcanzar a preparar y entregar a la mensajería antes de que cierre). Entre los que tienen todo el pedido elige el más cercano. Si la entrega es para hoy, cuenta desde la hora actual.",
        "status": "ok"
      },
      {
        "title": "División entre dos puntos",
        "text": "Si ningún punto tiene todo y el negocio lo permite, el más cercano aporta lo que puede y otro completa. Un pedido dividido genera dos entregas.",
        "status": "ok"
      },
      {
        "title": "Cotización",
        "text": "(base + kilómetros × tarifa por km) × factor de franja × factor de demanda, redondeado hacia arriba, más el recargo por división. Si aplican varios recargos de franja, se toma el mayor. La tarifa, los recargos por domingo, noche y feriado, las franjas y los feriados se cargan como datos.",
        "status": "ok"
      },
      {
        "title": "Próxima franja posible",
        "text": "Si la franja pedida no se puede, sugiere la siguiente disponible.",
        "status": "ok"
      },
      {
        "title": "Reserva de stock en el punto correcto",
        "text": "Cada punto tiene su propia opción de envío, así Medusa reserva el stock en el punto que despacha.",
        "status": "ok"
      },
      {
        "title": "Envíos con Todo Envío",
        "text": "Cotizar y crear el envío por la API de Todo Envío, recibir el estado por aviso automático y guardar el seguimiento. Falta la documentación de la API y las credenciales de prueba. La propuesta es que su costo quede como respaldo de la fórmula propia.",
        "status": "pend"
      }
    ]
  },
  {
    "id": "entregas",
    "title": "Ciclo de una entrega",
    "intro": "Al confirmarse un pedido el sistema crea la ficha con el punto de retiro, el destinatario, la dirección, la fecha, la franja y los productos.",
    "items": [
      {
        "title": "Estados",
        "text": "Programado (si la fecha es futura), Pedido recibido, Preparando, Listo para retirar, Enviado, Entregado. Desde cualquier estado activo se puede pasar a Problema o a Cancelado. Al resolver un problema se vuelve al estado en que estaba. Los programados pasan solos a Pedido recibido el día de la entrega.",
        "status": "ok"
      },
      {
        "title": "Reglas",
        "text": "Reportar un problema exige contar el motivo. Marcar Enviado exige la mensajería. No se puede saltar pasos.",
        "status": "ok"
      },
      {
        "title": "Historial",
        "text": "Cada cambio queda registrado con quién, cuándo y de qué estado a cuál.",
        "status": "ok"
      },
      {
        "title": "Pedidos anteriores",
        "text": "Un script crea las fichas de pedidos que no tenían (crear-entregas-faltantes).",
        "status": "ok"
      },
      {
        "title": "Venta en el historial de stock",
        "text": "Registrar la salida de stock como movimiento de venta cuando el Guardián despacha.",
        "status": "pend"
      },
      {
        "title": "Avisos al cliente por estado",
        "text": "Email al cliente cuando el pedido cambia de estado.",
        "status": "pend"
      }
    ]
  },
  {
    "id": "automaticas",
    "title": "Tareas automáticas",
    "intro": "Corren solas, sin que nadie las dispare.",
    "items": [
      {
        "title": "Pedido nuevo",
        "text": "Crea la ficha de entrega, avisa en la campana y manda el email de confirmación (si Resend está conectado). Un email que falla no afecta al pedido.",
        "status": "ok"
      },
      {
        "title": "Aviso de stock bajo",
        "text": "Cuando un producto cruza el mínimo hacia abajo en un punto, crea un aviso en la campana.",
        "status": "ok"
      },
      {
        "title": "Resumen diario de reposición",
        "text": "Todos los días a las 9 (Argentina) deja en la campana cuántos productos hay que reponer y en qué punto.",
        "status": "ok"
      },
      {
        "title": "Recordatorios de fechas",
        "text": "Todos los días a las 9 (Argentina) manda los emails de cumpleaños y aniversarios que se acercan.",
        "status": "conectar"
      }
    ]
  },
  {
    "id": "integraciones",
    "title": "Conexiones con otros servicios",
    "intro": "Cada una se activa cargando variables de entorno; sin ellas el sistema usa una alternativa para poder probar.",
    "items": [
      {
        "title": "Mercado Pago",
        "text": "Variables MERCADOPAGO_ACCESS_TOKEN, MERCADOPAGO_WEBHOOK_SECRET, BACKEND_URL y STOREFRONT_URL. Con un token que empieza con TEST usa el entorno de prueba.",
        "status": "conectar"
      },
      {
        "title": "Resend (emails)",
        "text": "Variables RESEND_API_KEY y RESEND_FROM. Activa los emails de pedido y los recordatorios.",
        "status": "conectar"
      },
      {
        "title": "Fotos en S3 o Cloudflare R2",
        "text": "Variables S3_BUCKET, S3_FILE_URL, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_ENDPOINT, S3_REGION y S3_ACL. Obligatorio en producción: sin esto las fotos se pierden en cada actualización.",
        "status": "conectar"
      },
      {
        "title": "Redis",
        "text": "Variable REDIS_URL. En producción maneja eventos, tareas y bloqueos; en desarrollo se usa memoria.",
        "status": "ok"
      },
      {
        "title": "Base de datos administrada",
        "text": "DATABASE_URL, y DATABASE_SSL=true para Supabase, Neon y similares.",
        "status": "ok"
      },
      {
        "title": "Mapas",
        "text": "El mapa del panel y la búsqueda de direcciones usan OpenStreetMap y Nominatim, sin clave y con límite de uso razonable. Si el volumen crece se cambia por Google Maps.",
        "status": "ok"
      },
      {
        "title": "Todo Envío",
        "text": "Ver Logística: pendiente de documentación y credenciales.",
        "status": "pend"
      }
    ]
  },
  {
    "id": "reglas",
    "title": "Reglas de seguridad y consistencia",
    "intro": "Lo que el sistema garantiza por sí mismo.",
    "items": [
      {
        "title": "Precios y stock siempre del servidor",
        "text": "El navegador no puede fijar un precio ni agregar más de lo que hay.",
        "status": "ok"
      },
      {
        "title": "Cada cliente ve lo suyo",
        "text": "Las personas y fechas se verifican por dueño; otro cliente recibe un no encontrado.",
        "status": "ok"
      },
      {
        "title": "Stock nunca por debajo de lo reservado",
        "text": "Los ajustes no pueden dejar menos que lo ya reservado por pedidos.",
        "status": "ok"
      },
      {
        "title": "Planillas todo o nada",
        "text": "Una planilla con un error no se aplica a medias.",
        "status": "ok"
      },
      {
        "title": "Operaciones con compensación",
        "text": "Los procesos de varios pasos (alta de punto, ajustes, cambios de estado) se deshacen si un paso falla.",
        "status": "ok"
      },
      {
        "title": "Emails y webhooks",
        "text": "El texto del cliente se escapa en los emails y los avisos de Mercado Pago se verifican con firma.",
        "status": "ok"
      }
    ]
  }
]
