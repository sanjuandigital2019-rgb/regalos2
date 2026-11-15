"""Manual para el cliente (Alejandro): cómo funciona todo el sistema, en lenguaje simple.

Uso: python3 docs/manuales/fuente/build_cliente.py docs/manuales
Reutiliza el estilo de build.py sin volver a generar los otros manuales.
"""
import html
import os
import re
import sys

src = open(os.path.join(os.path.dirname(__file__), "build.py"), encoding="utf-8").read()
# Se toma solo la parte de estilos y plantilla (antes de los manuales)
head = src.split("# ---------------------------------------------------------------- manual del sistema")[0]
head = head.replace("from content import SYSTEM, ENDPOINTS, MODULES", "")
head = head.replace("OUT = sys.argv[1]", "OUT = sys.argv[1]")
ns = {"__file__": __file__}
exec(compile(head, "build_head", "exec"), ns)
page, table, esc = ns["page"], ns["table"], ns["esc"]

STEP = '<div class="item"><h3>{n}. {t}</h3><p>{d}</p></div>'


def steps(rows):
    return "".join(STEP.format(n=i + 1, t=esc(t), d=d) for i, (t, d) in enumerate(rows))


def items(rows):
    return "".join(f'<div class="item"><h3>{esc(t)}</h3><p>{d}</p></div>' for t, d in rows)


PILL = {"ok": '<span class="pill ok" style="margin:0">Listo</span>',
        "conectar": '<span class="pill conectar" style="margin:0">Hecho, falta conectar la cuenta</span>',
        "pend": '<span class="pill pend" style="margin:0">Pendiente</span>'}

toc = []
body = ""


def section(id_, title, intro, content):
    global body
    toc.append((id_, title))
    body += f'<section id="{id_}"><h2>{esc(title)}</h2><p class="intro">{intro}</p>{content}</section>'


# 1 -------------------------------------------------------------
section("idea", "La idea en una página",
        "Regalos es una tienda web que ayuda a encontrar, armar, programar y entregar regalos. Los regalos no salen de un depósito único: salen del <b>punto aliado</b> más conveniente, un comercio que guarda stock de la empresa. Todo se maneja desde el navegador; no hay app para descargar.",
        steps([
            ("El cliente encuentra o arma su regalo", "Elige entre tres caminos (necesito un regalo ya, soy nuevo y quiero ayuda, quiero explorar) o arma una caja a su gusto."),
            ("Elige cuándo y dónde", "Pone la dirección, el día, la franja horaria (mañana, tarde o noche) y las instrucciones para quien entrega."),
            ("Paga online", "Con Mercado Pago, o como invitado sin crear cuenta. El pedido queda confirmado."),
            ("El sistema elige el punto", "Elige el punto aliado abierto, con stock y más cercano a la dirección, y calcula el costo del envío."),
            ("El Guardián coordina", "Le llega un aviso con la ficha completa: qué preparar, dónde retirar y a dónde llevar. Pide la mensajería y va marcando cada paso."),
            ("El regalo llega y el negocio recuerda", "Se entrega, el pedido se cierra y el sistema avisa al cliente de las fechas importantes del año siguiente."),
        ]))

# 2 -------------------------------------------------------------
section("quien", "Quién usa qué",
        "Cuatro tipos de personas usan el sistema. Los tres primeros trabajan en pantallas distintas del mismo sistema.",
        table(["Quién", "Qué hace", "Dónde entra"], [
            ["<b>Cliente</b>", "Busca regalos, arma cajas, compra, guarda personas y fechas.", "La tienda web (pensada primero para celular)."],
            ["<b>Administración</b>", "Carga productos, precios, fotos, puntos aliados, stock y tarifas; mira pedidos y clientes.", "El panel de administración, en <code>/app</code>."],
            ["<b>Guardián</b>", "Coordina cada entrega: prepara, pide la mensajería, avisa problemas y marca el estado.", "La sección <b>Entregas</b> del mismo panel, pensada para el celular."],
            ["<b>Punto aliado</b>", "Guarda el stock y arma la caja cuando le avisan.", "No entra al sistema: lo coordina el Guardián (un portal propio queda para la fase 2)."],
        ]))

# 3 -------------------------------------------------------------
section("cliente", "Lo que ve y hace el cliente",
        "Todo está en español de Argentina, con precios en pesos sin centavos y sin impuestos agregados.",
        items([
            ("Los tres caminos de entrada", "<b>Necesito un regalo ya:</b> muestra solo lo que tiene stock ahora, del más barato al más caro, con tope de presupuesto. <b>Soy nuevo y quiero ayuda:</b> el asistente pregunta para quién es, la ocasión, los gustos y el presupuesto, y sugiere regalos con stock. <b>Quiero explorar:</b> el catálogo completo."),
            ("Catálogo con filtros", "Búsqueda y filtros por intención (sorprender, conmover, alegrar, acompañar, agradecer, celebrar, consentir), ocasión, destinatario, edad, género, intereses, tipo de regalo y precio. Un producto puede tener varias etiquetas. Los filtros salen de las etiquetas que la administración le carga a cada producto. Para ver solo lo que hay con stock ahora está el camino «Necesito un regalo ya»."),
            ("Chispa, la guía", "Una mascota en la esquina que acompaña sin insistir: se presenta sola una vez en la portada y en el armador de cajas, se va sola a los segundos, y si el cliente dice «no, gracias» no vuelve a aparecer sola. Queda quieta por si la quiere llamar."),
            ("Chat con Chispa", "El cliente puede conversar con Chispa: le pregunta cómo funciona la tienda o para quién es el regalo, y Chispa responde con lo que sabe de RegalarIA y con el catálogo y el stock de ese momento, mostrando tarjetas de los regalos que recomienda. Si le preguntan algo que no sabe (devoluciones, facturación, cobertura), lo dice en vez de inventarlo. Nunca nombra un producto que no exista."),
            ("Cajas personalizadas", "El cliente elige el tamaño (chica, mediana o grande), los productos, los extras (por ejemplo un globo) y escribe el mensaje de la tarjeta, o pide ayuda a la IA (ver abajo). Cada tamaño tiene su máximo de productos, extras y largo del mensaje. El precio se calcula solo y el sistema no deja agregar algo sin stock ni pasarse del límite."),
            ("Carrito y compra", "Las cajas se ven agrupadas con su contenido y el mensaje. Se puede comprar como invitado o con cuenta. Se elige el día, la franja e instrucciones como «Timbre 4B»; todo eso viaja al Guardián."),
            ("Pago", "Mercado Pago: el cliente paga allá y vuelve a la tienda; el pedido solo se confirma con un pago aprobado por el monto exacto. Llega un email de confirmación con el mensaje de la tarjeta."),
            ("Ingreso con Google", "El cliente puede crear su cuenta o ingresar con su cuenta de Google, sin contraseña. También puede comprar como invitado. Se activa al cargar las credenciales de Google."),
            ("Dedicatoria con IA", "Si el cliente no sabe qué escribir en la tarjeta, cuenta para quién es y elige un tono (cariñoso, divertido, emotivo o formal), y la IA le sugiere una dedicatoria que puede editar o pedir de nuevo. Tiene límites de uso para controlar el gasto."),
            ("Asistente con IA", "Además de ordenar por coincidencias, la IA elige los tres regalos que mejor le quedan a la persona y explica en una frase por qué. Solo elige entre regalos que ya tienen stock y entran en el presupuesto."),
            ("Cuenta, personas y fechas", "Con cuenta, el cliente ve su historial y sus direcciones, y guarda a las personas importantes (nombre, quién es, gustos) con su cumpleaños o aniversario. Elige con cuánta anticipación quiere el aviso: 3, 7 o 14 días. Cada cliente ve solo lo suyo."),
            ("Mails después de la compra", "Cuando el Guardián marca la entrega como entregada, el comprador recibe un mail avisando que su regalo llegó. A las 24 horas de la compra recibe un mail de agradecimiento, y si es su primera compra ese mismo mail trae la bienvenida a RegalarIA."),
            ("El QR del regalo", "El Guardián imprime un QR desde la ficha y lo pega en la caja. Quien recibe el regalo lo escanea y ve la dedicatoria y lo que hay adentro, sin precios, y puede conocer la tienda desde ahí."),
            ("Recordatorios", "Todos los días a las 9 (hora de Argentina) el sistema manda por email las fechas que se acercan, con un acceso a las sugerencias. Cada fecha se avisa una sola vez por año."),
        ]))

# 4 -------------------------------------------------------------
section("puntos", "Puntos aliados y stock",
        "El stock no es uno solo: vive en cada punto aliado. Por eso el sistema sabe qué se puede entregar hoy y desde dónde.",
        items([
            ("Alta de un punto", "En <b>Puntos aliados</b> se carga el nombre, la dirección sobre un mapa, los horarios por día (con varios tramos), cuántos pedidos puede preparar por franja y cuánto tarda en prepararlos. Al crearlo queda listo para despachar."),
            ("Stock por punto", "Una matriz muestra cuánto hay de cada producto en cada punto, con alertas en rojo. Se puede sumar o fijar cantidades, <b>transferir entre puntos</b> (solo lo disponible) y cargar todo con una <b>planilla de Excel</b>."),
            ("Planilla de stock", "Columnas <code>sku</code>, <code>punto</code>, <code>cantidad</code> y <code>modo</code> (fijar o sumar). Es todo o nada: si una fila tiene un error no se aplica ninguna y se informa cuál es."),
            ("Reposición y alertas", "Se define un mínimo y un objetivo por producto. Cuando un producto baja del mínimo en un punto, suena la campana del panel, y todos los días a las 9 queda un resumen de qué reponer. Todos los movimientos quedan en un historial."),
        ]))

# 5 -------------------------------------------------------------
section("motor", "Cómo se elige el punto y cuánto cuesta el envío",
        "Es el corazón del sistema. Lo hace solo, mientras el cliente compra.",
        '<ol class="steps">'
        "<li><b>Descarta</b> los puntos cerrados en esa franja, sin capacidad libre o que no tienen todos los productos del pedido (incluidos los de la caja).</li>"
        "<li><b>Elige el más cercano</b> a la dirección de entrega entre los que quedan.</li>"
        "<li>Si ningún punto tiene todo, <b>propone la próxima franja posible</b> o, si el negocio lo permite, <b>dividir el pedido entre dos puntos</b> con un recargo.</li>"
        "<li><b>Calcula el envío</b> con la fórmula de abajo.</li></ol>"
        "<pre>Envío = (base + km × tarifa por km) × factor de franja × factor de demanda</pre>"
        "<p>La administración ajusta todos esos valores sin programar: la base, el costo por kilómetro y los recargos por domingo, noche o feriado. El factor de demanda sube cuando una franja se llena. Ejemplo: base $1.500 + 6 km × $400 = <b>$3.900</b>; un domingo con factor 1,3 da <b>$5.070</b>.</p>"
        '<div class="note"><b>Importante:</b> hoy el motor está hecho y probado, pero en el checkout el envío todavía cuesta un precio fijo por punto ($3.900 en los datos de muestra). Conectar el cotizador al checkout es el próximo paso de logística.</div>')

# 6 -------------------------------------------------------------
section("guardian", "La entrega y el Guardián",
        "Cada pedido pagado genera una <b>ficha de entrega</b> y un aviso en la campana del panel. El Guardián la recorre así:",
        '<pre>Programado (si es para una fecha futura)\n'
        '   ▼\nPedido recibido   → pago aprobado, llega el aviso\n'
        '   ▼\nPreparando        → el punto arma la caja y la tarjeta\n'
        '   ▼\nListo para retirar → el Guardián pide la mensajería\n'
        '   ▼\nEnviado           → se carga mensajería, costo real y link de seguimiento\n'
        '   ▼\nEntregado         → el pedido se cierra\n\n'
        'En cualquier paso: Problema (dirección errónea, sin stock, destinatario ausente, demora).\n'
        'Al resolverlo vuelve al estado en que estaba.</pre>'
        + items([
            ("Qué ve en la ficha", "Número de pedido, qué preparar (cada caja con su contenido y el mensaje de la tarjeta), dónde retirar, a dónde llevar con mapa y llamada con un toque, la franja y las instrucciones."),
            ("Reglas que cuidan al negocio", "Reportar un problema exige contar el motivo. Marcar Enviado exige la mensajería. No se pueden saltar pasos. Cada cambio queda registrado: quién, cuándo y de qué estado a cuál."),
            ("Costo estimado vs. real", "El sistema guarda el costo estimado y el que realmente se pagó a la mensajería. Con esos datos se ajustan las tarifas y se negocia cuando haya volumen."),
        ]))

# 7 -------------------------------------------------------------
section("admin", "El panel de administración",
        "Es el panel estándar de Medusa más secciones propias, todas en español.",
        table(["Sección", "Para qué"], [
            ["Productos, pedidos, clientes y precios", "Alta y edición con fotos; lista de pedidos y clientes; cupones de descuento."],
            ["Datos de regalo (dentro de cada producto)", "Tipo (producto, extra, tarjeta o caja) y etiquetas de ocasión, para quién, gustos y edad. Alimentan los filtros y el asistente."],
            ["Puntos aliados", "Alta y edición con mapa, horarios y capacidad."],
            ["Stock por punto", "Matriz de stock, transferencias, planilla, reposición y movimientos."],
            ["Entregas", "La pantalla de los Guardianes, con pestañas por estado."],
            ["Campana de avisos", "Pedido nuevo, problemas de entrega y stock bajo."],
            ["Ayuda", "El manual del sistema, dentro del panel."],
        ]))

# 8 -------------------------------------------------------------
section("estado", "Qué está listo y qué falta",
        "Contado sin vueltas, contra lo que se pidió para la versión 1.",
        table(["Lo pedido", "Estado", "Detalle"], [
            ["Home con los 3 caminos, diseño para celular", PILL["ok"], ""],
            ["Catálogo, etiquetas, filtros y buscador", PILL["ok"], "El filtro de disponibilidad en el catálogo no está: se cubre con «Necesito un regalo ya»."],
            ["Cajas personalizadas con validación de stock y límites", PILL["ok"], ""],
            ["Carrito, compra como invitado y cuenta opcional", PILL["ok"], ""],
            ["Ingreso con Google", PILL["conectar"], "Está hecho; falta crear las credenciales en Google y cargarlas."],
            ["Cobro con Mercado Pago", PILL["conectar"], "Probado con una simulación; falta probarlo con la cuenta real del negocio."],
            ["Emails de confirmación y recordatorios", PILL["conectar"], "Salen al conectar Resend."],
            ["Aviso de «llegó tu regalo», agradecimiento a las 24 h y bienvenida", PILL["conectar"], "Están hechos; salen al conectar Resend."],
            ["Personas, fechas y recordatorios", PILL["ok"], "Los emails salen al conectar Resend."],
            ["Asistente de regalos y «Necesito un regalo ya»", PILL["ok"], "Ordena por coincidencia de etiquetas."],
            ["La IA ayuda a elegir, a escribir la dedicatoria y conversa (Chispa)", PILL["conectar"], "Está hecho con DeepSeek; falta cargar la clave. Cada uso cuesta mucho menos de un centavo de dólar, y hay límites de uso."],
            ["Mascota guía que acompaña sin insistir", PILL["ok"], "Se llama Chispa."],
            ["QR físico con la dedicatoria y página del destinatario sin precios", PILL["ok"], "Falta probarlo con un pedido real."],
            ["Filtros de intención y género", PILL["ok"], ""],
            ["Puntos aliados, stock, transferencias, planilla y alertas", PILL["ok"], ""],
            ["Motor de asignación de punto y cotizador", PILL["ok"], "Hecho y probado."],
            ["Cotizador conectado al checkout", PILL["pend"], "Hoy el envío es un precio fijo por punto."],
            ["Panel de Guardianes con estados y problemas", PILL["ok"], ""],
            ["Página de seguimiento para el cliente y avisos por estado", PILL["pend"], "Pendiente."],
            ["Dirección con autocompletado de Google Maps", PILL["pend"], "Hoy usa OpenStreetMap, gratis y sin clave. Se cambia por Google Maps si el volumen crece."],
            ["Guardián que ve solo Entregas", PILL["pend"], "Hoy todos los usuarios del panel ven todo."],
            ["Pantalla para crear y editar tamaños de caja", PILL["pend"], "Hoy se cargan con los datos iniciales."],
            ["Favoritos y «repetir un regalo anterior»", PILL["pend"], "Pendiente."],
            ["Fotos de los productos subidas desde el panel", PILL["conectar"], "Necesitan un almacenamiento externo; sin él se pierden al actualizar."],
            ["Envíos automáticos con Todo Envío", PILL["pend"], "Falta su documentación y credenciales. Por ahora el Guardián coordina la mensajería a mano."],
        ]) + '<p>Esto es lo que cubre la versión 1. App móvil, WhatsApp automático, recomendaciones con IA, portal para puntos aliados y facturación electrónica están planteados como fase 2.</p>')

# 9 -------------------------------------------------------------
section("pedimos", "Lo que necesitamos de tu parte",
        "Para dejar la plataforma lista para vender, hace falta cargar los datos reales del negocio.",
        '<ul class="list">'
        "<li><b>Cuentas de servicios:</b> Google (ingreso con Google), DeepSeek (la IA: chat, dedicatorias y asistente), Resend (emails) y Mercado Pago.</li>"
        "<li><b>Marca y productos:</b> logo, colores, fotos y textos de cada producto, con su precio y las etiquetas (ocasión, para quién, gustos).</li>"
        "<li><b>Puntos aliados:</b> dirección, horarios, cuántos pedidos puede preparar cada uno y su stock inicial.</li>"
        "<li><b>Tarifas de envío:</b> costo base, costo por kilómetro y recargos por domingo, noche y feriados.</li>"
        "<li><b>Cuentas a nombre del negocio:</b> Mercado Pago, un dominio propio, el servicio de emails y el de fotos.</li>"
        "<li><b>Textos legales:</b> términos de uso y política de privacidad.</li>"
        "<li><b>Un referente</b> que pruebe cada entrega y la apruebe.</li></ul>"
        '<div class="note">Para probar hoy no hace falta nada de eso: la tienda tiene un catálogo de muestra con fotos de ejemplo y un pago de prueba, y el recorrido completo (comprar, que llegue al Guardián, marcarlo entregado) funciona igual. Los precios y puntos de muestra son ilustrativos.</div>')

out = sys.argv[1]
os.makedirs(out, exist_ok=True)
html_text = page(
    "Cómo funciona Regalos",
    "Manual para Alejandro",
    "Una guía simple de todo el sistema, de punta a punta: qué hace el cliente, cómo se elige desde dónde sale cada regalo, quién lo lleva y qué está listo hoy. Pensada para leer en el celular.",
    toc, body,
)
open(os.path.join(out, "manual-alejandro.html"), "w", encoding="utf-8").write(html_text)
print("ok")
