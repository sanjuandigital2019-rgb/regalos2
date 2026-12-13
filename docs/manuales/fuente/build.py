import html, json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from content import SYSTEM, ENDPOINTS, MODULES

OUT = sys.argv[1]
esc = html.escape

LOGO = '''<svg viewBox="0 0 64 64" role="img" aria-label="Logo de Regalos"><g fill="none" stroke="var(--wine)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M32 33 C 21 8, 3 15, 6 31 C 9 47, 23 52, 32 33 Z"/><path d="M32 33 C 43 8, 61 15, 58 31 C 55 47, 41 52, 32 33 Z"/><path d="M31 36 L24 58"/><path d="M33 36 L40 58"/></g><circle cx="32" cy="33" r="4.4" fill="var(--brass)"/></svg>'''

CSS = '''
:root{--paper:#F1F2EF;--panel:#E7E9E5;--ink:#14181B;--muted:#586065;--line:#D3D6D1;--wine:#6E1F30;--brass:#9A7F3F;--ok:#2F5D45;--wait:#8A5A1B;--display:"Bodoni Moda","Didot","Bodoni 72",Georgia,serif;--body:"Instrument Sans",system-ui,-apple-system,"Segoe UI",sans-serif}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--paper:#0F1315;--panel:#171C1F;--ink:#ECEDE8;--muted:#98A0A3;--line:#2A3135;--wine:#D58A9A;--brass:#C8AE70;--ok:#7DB596;--wait:#D2A25E;color-scheme:dark}}
*{box-sizing:border-box}
body{margin:0;background:var(--paper);color:var(--ink);font-family:var(--body);font-size:16px;line-height:1.6;padding-inline:18px}
.wrap{max-width:900px;margin-inline:auto;padding-block:8px 64px}
h1,h2,h3{font-family:var(--display);font-weight:500;letter-spacing:-.01em;text-wrap:balance;margin:0}
h1{font-size:clamp(34px,7vw,56px);line-height:1.05}
h2{font-size:clamp(26px,4.5vw,34px);margin:0 0 14px}
h3{font-size:19px;margin:0 0 4px}
p{margin:0 0 12px}
a{color:var(--wine)}
.label{font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:var(--muted);font-weight:600}
.top{display:flex;align-items:center;gap:14px;padding-block:22px;border-bottom:1px solid var(--line)}
.top svg{width:40px;height:40px;flex:none}
.top .name{font-family:var(--display);font-size:22px;letter-spacing:.14em;text-transform:uppercase;line-height:1}
.top .sub{font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:var(--muted);margin-top:5px}
.hero{padding-block:44px 28px}
.hero p{color:var(--muted);font-size:18px;max-width:56ch;margin-top:14px}
.toc{border:1px solid var(--line);padding:16px 20px;margin-block:20px 8px}
.toc ol{margin:8px 0 0;padding-left:20px;columns:2;column-gap:28px}
.toc li{break-inside:avoid;padding-block:2px}
section{padding-block:36px;border-top:1px solid var(--line)}
.intro{color:var(--muted)}
.item{padding-block:14px;border-top:1px solid var(--line)}
.item:first-of-type{border-top:0}
.item p{color:var(--muted);margin:2px 0 0}
.pill{display:inline-block;font-size:11px;letter-spacing:.1em;text-transform:uppercase;font-weight:600;margin-left:8px;vertical-align:middle;white-space:nowrap}
.pill.ok{color:var(--ok)}.pill.conectar{color:var(--wait)}.pill.pend{color:var(--muted)}
table{border-collapse:collapse;width:100%;font-size:15px}
.scroll{overflow-x:auto;margin-block:10px 16px}
th,td{text-align:left;vertical-align:top;padding:9px 12px 9px 0;border-top:1px solid var(--line)}
th{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);font-weight:600;border-top:0}
code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.88em;background:var(--panel);padding:1px 5px;word-break:break-word}
pre{background:var(--panel);padding:14px;overflow-x:auto;font-size:13px;line-height:1.5;margin:8px 0 16px}
ol.steps,ul.list{padding-left:22px;margin:6px 0 14px}
ol.steps li,ul.list li{padding-block:3px}
.note{border-left:3px solid var(--brass);padding:8px 14px;margin-block:12px;background:var(--panel);font-size:15px}
.sw{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px;margin-block:12px}
.sw div{border:1px solid var(--line)}.sw i{display:block;height:64px}.sw span{display:block;padding:8px 10px;font-size:13px;line-height:1.35}
.case{display:grid;grid-template-columns:28px minmax(0,1fr);gap:0 12px;padding-block:14px;border-top:1px solid var(--line)}
.case input{width:20px;height:20px;margin-top:4px;accent-color:var(--wine)}
.case .id{font-size:12px;letter-spacing:.1em;color:var(--brass);font-weight:600}
.case .ex{color:var(--muted)}
.case .ex b{color:var(--ink);font-weight:600}
.bar{position:sticky;top:0;background:var(--paper);border-bottom:1px solid var(--line);padding-block:10px;font-size:14px;z-index:2;display:flex;justify-content:space-between;gap:12px}
footer{border-top:1px solid var(--line);padding-block:24px;color:var(--muted);font-size:14px}
@media (max-width:560px){.toc ol{columns:1}}
'''

def page(title, kicker, lead, toc, body, extra_script=""):
    toc_html = "".join(f'<li><a href="#{i}">{esc(t)}</a></li>' for i, t in toc)
    return f'''<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{esc(title)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bodoni+Moda:opsz,wght@6..96,400;6..96,500;6..96,600&family=Instrument+Sans:wght@400;500;600&display=swap">
<style>{CSS}</style></head><body><div class="wrap">
<header class="top">{LOGO}<div><div class="name">Regalos</div><div class="sub">Galería de regalos</div></div></header>
<div class="hero"><span class="label">{esc(kicker)}</span><h1 style="margin-top:10px">{esc(title)}</h1><p>{lead}</p></div>
<nav class="toc" aria-label="Contenido"><span class="label">Contenido</span><ol>{toc_html}</ol></nav>
{body}
<footer>Regalos · San Juan, Argentina · Octubre de 2026</footer></div>{extra_script}</body></html>'''

PILL = {"ok": "Funciona", "conectar": "Programado, falta conectar", "pend": "Pendiente"}

def table(head, rows, cls=""):
    th = "".join(f"<th>{esc(h)}</th>" for h in head)
    tr = "".join("<tr>" + "".join(f"<td>{c}</td>" for c in r) + "</tr>" for r in rows)
    return f'<div class="scroll"><table><thead><tr>{th}</tr></thead><tbody>{tr}</tbody></table></div>'

# ---------------------------------------------------------------- manual del sistema
def manual_sistema():
    body = ""
    toc = []
    for s in SYSTEM:
        toc.append((s["id"], s["title"]))
        items = "".join(
            f'<div class="item"><h3>{esc(h)}<span class="pill {st}">{PILL[st]}</span></h3><p>{esc(t)}</p></div>'
            for h, t, st in s["items"]
        )
        body += f'<section id="{s["id"]}"><h2>{esc(s["title"])}</h2><p class="intro">{esc(s["intro"])}</p>{items}</section>'
    toc += [("api", "Rutas de la API"), ("datos", "Módulos y datos"), ("resumen-final", "Resumen de estado")]
    body += '<section id="api"><h2>Rutas de la API</h2><p class="intro">Para quien programe una app o una conexión nueva. Las de la tienda llevan la clave pública en el encabezado x-publishable-api-key; las de admin, el usuario del panel.</p>'
    body += table(["Zona", "Ruta", "Para qué"], [[a, f"<code>{esc(b)}</code>", esc(c)] for a, b, c in ENDPOINTS]) + "</section>"
    body += '<section id="datos"><h2>Módulos y datos</h2><p class="intro">Tres módulos propios sobre Medusa. Cada uno trae sus tablas y migraciones.</p>'
    body += table(["Módulo", "Qué guarda"], [[f"<code>{a}</code>", esc(b)] for a, b in MODULES])
    body += '<p>Los datos iniciales cargan la región Argentina en pesos, tres puntos de muestra con su stock, la tarifa de envío, tres franjas, feriados, tamaños de caja y un catálogo de muestra. Con <code>SEED_SAMPLE_DATA=false</code> se cargan solo la región, la tarifa, las franjas y los feriados, para empezar con datos reales.</p></section>'
    counts = {"ok": 0, "conectar": 0, "pend": 0}
    for s in SYSTEM:
        for _, _, st in s["items"]:
            counts[st] += 1
    body += f'<section id="resumen-final"><h2>Resumen de estado</h2>' + table(
        ["Estado", "Cantidad", "Qué significa"],
        [
            [f'<span class="pill ok" style="margin:0">Funciona</span>', counts["ok"], "Programado y probado"],
            [f'<span class="pill conectar" style="margin:0">Programado, falta conectar</span>', counts["conectar"], "Está hecho; se activa conectando la cuenta real (Mercado Pago, Resend, fotos)"],
            [f'<span class="pill pend" style="margin:0">Pendiente</span>', counts["pend"], "Todavía no está programado"],
        ],
    ) + '<p>Lo pendiente de mayor peso es Todo Envío, que depende de la documentación de su API, y conectar las cuentas reales del negocio (ver docs/produccion.md).</p></section>'
    return page("Manual del sistema", "Todo lo que hace RegalarIA", "Qué hace cada parte de la plataforma, qué está funcionando, qué está programado y falta conectar, y qué está pendiente. Es la lista completa, sin promesas.", toc, body)

# ---------------------------------------------------------------- manual de pruebas
CASES = [
 ("Tienda", [
  ("T01", "Inicio", "Abrí la tienda.", "Se ve el logo del lazo, el título «El regalo justo, sin vueltas» y tres caminos, ninguno con «Próximamente»."),
  ("T02", "Filtros del catálogo", "Entrá a Catálogo, tildá Ocasión > Cumpleaños.", "Quedan solo los productos de cumpleaños (5 en los datos de muestra) y aparece un chip que se puede quitar."),
  ("T03", "Buscador", "Escribí «choco» en el buscador del catálogo.", "Aparece Chocolate Premium."),
  ("T04", "Orden", "Ordená por Menor precio y por Mayor precio.", "La lista se reordena y los precios van de menor a mayor y al revés."),
  ("T05", "Ficha de producto", "Abrí Chocolate Premium.", "Muestra el precio en pesos sin centavos, el botón Agregar al carrito y Ideal para con ocasión, para quién y gustos."),
 ]),
 ("Armador de cajas y carrito", [
  ("C01", "Caja completa", "Armar caja > tamaño Mediana > 3 productos > 1 extra > escribí un mensaje > agregar al carrito.", "El carrito muestra una sola caja agrupada con su contenido y el mensaje. El precio es caja + productos + extras."),
  ("C02", "Límites del tamaño", "En una caja Chica intentá poner un tercer producto.", "No lo permite y explica el máximo."),
  ("C03", "Mensaje largo", "Escribí un mensaje más largo que el máximo del tamaño.", "Avisa el límite y no agrega la caja."),
  ("C04", "Sin stock", "Con un producto sin stock en ningún punto, intentá agregarlo.", "No se puede agregar."),
  ("C05", "Quitar caja", "En el carrito quitá la caja.", "Se va entera, con todo su contenido."),
 ]),
 ("Checkout y pagos", [
  ("K01", "Compra como invitado", "Con un producto en el carrito, completá dirección, entrega, envío y pago de prueba.", "Llega a la confirmación con el número de pedido."),
  ("K02", "Día, franja e instrucciones", "En Entrega elegí un día, una franja y escribí «Timbre 4B».", "No deja elegir un día pasado. Después de comprar, el pedido aparece en Entregas del panel con esa fecha, franja e instrucciones."),
  ("K03", "Sin IVA", "Mirá el resumen del carrito y del pedido.", "No hay ninguna línea de IVA ni impuestos."),
  ("K04", "Compra con cuenta", "Registrate, comprá y entrá a Mi cuenta > Pedidos.", "El pedido figura en la lista."),
  ("K05", "Mercado Pago (cuando esté conectado)", "Pagá con una tarjeta de prueba aprobada, otra rechazada, y devolvé un pago.", "Aprobada confirma el pedido; rechazada no crea pedido; la devolución se ve en Mercado Pago."),
 ]),
 ("Cuenta, personas y asistente", [
  ("A01", "Registro e ingreso", "Registrate, cerrá sesión e ingresá de nuevo.", "Entra a Mi cuenta sin errores."),
  ("A02", "Direcciones", "Agregá, editá y borrá una dirección.", "La lista se actualiza cada vez."),
  ("A03", "Personas y fechas", "Mi cuenta > Personas y fechas: agregá a «Mamá» con cumpleaños el 20 de octubre, aviso 7 días antes.", "Aparece en la lista con «Cumpleaños: 20 de octubre · aviso 7 días antes»."),
  ("A04", "Validación", "Intentá guardar sin día o sin mes.", "Pide completar la fecha."),
  ("A05", "Privacidad", "Con otra cuenta, mirá Personas y fechas.", "No ve nada de la primera cuenta."),
  ("A06", "Quitar persona", "Tocá Quitar en una persona.", "Desaparece de la lista."),
  ("S01", "Asistente", "Pareja, Aniversario, gusto Dulce, presupuesto 10000.", "Muestra sugerencias con stock y de hasta $10.000, las que más coinciden primero."),
  ("S02", "Asistente sin resultados", "Probá con presupuesto 100.", "Dice que no hay nada con stock en ese presupuesto."),
  ("S03", "Necesito un regalo ya", "Abrí el camino y poné un tope de presupuesto.", "Lista productos con stock, del más barato al más caro, dentro del tope."),
 ]),
 ("Panel de administración", [
  ("D01", "Ingreso al panel", "Entrá a /app con tu usuario.", "Ves las secciones Puntos aliados, Stock por punto, Entregas y Ayuda."),
  ("D02", "Alta de punto", "Puntos aliados > Nuevo: nombre, dirección (clic en el mapa), horarios y capacidad.", "El punto aparece en la lista y ya puede despachar."),
  ("D03", "Horarios con dos tramos", "Cargá un día con 9 a 13 y 16 a 20.", "Se guarda y se muestra resumido."),
  ("D04", "Ingreso de stock", "Stock por punto: sumá 5 de un producto en un punto.", "La matriz sube en 5 y Movimientos lo registra."),
  ("D05", "Transferencia", "Pasá 3 unidades de un punto a otro; después probá pasar más de las disponibles.", "La primera se hace; la segunda da error."),
  ("D06", "Planilla", "Importá una planilla correcta y otra con un sku inexistente.", "La correcta se aplica; la otra no aplica nada y dice en qué línea está el error."),
  ("D07", "Mínimo y aviso", "Fijá un mínimo mayor al stock actual de un producto.", "Aparece un aviso en la campana y en la pestaña Reposición."),
  ("D08", "Datos de regalo", "Editá las etiquetas de un producto.", "El filtro del catálogo de la tienda refleja el cambio."),
  ("D09", "Ayuda", "Abrí Ayuda.", "Se ve el manual completo, con el estado de cada función."),
 ]),
 ("Entregas del Guardián", [
  ("G01", "Pedido nuevo", "Hacé una compra como invitado.", "Llega un aviso «Pedido nuevo» a la campana y aparece una ficha en Pedido recibido."),
  ("G02", "Flujo completo", "Tomá la entrega y avanzá: Preparando, Listo para retirar, Enviado, Entregado.", "En Enviado pide la mensajería. Cada paso queda en el historial."),
  ("G03", "Problema", "Reportá un problema sin escribir el motivo; después con motivo; después resolvelo.", "Sin motivo no deja; con motivo avisa a los demás; al resolver vuelve al estado anterior."),
  ("G04", "Cancelar", "Cancelá una entrega activa.", "Pasa a Cancelado y sale de las activas."),
  ("G05", "Fecha futura", "Comprá para dentro de unos días.", "La ficha queda como Programado."),
  ("G06", "Desde el celular", "Abrí Entregas en el celular.", "Se lee sin zoom, los botones se tocan con el pulgar y el teléfono del destinatario se llama con un toque."),
 ]),
 ("Diseño y celular", [
  ("V01", "Sin scroll lateral", "En el celular (ancho 390) recorré inicio, catálogo, producto, carrito y checkout.", "Nunca se desplaza hacia los costados."),
  ("V02", "Tipografías", "Mirá los títulos y los textos.", "Los títulos son serif de alto contraste (Bodoni Moda); el resto, Instrument Sans."),
  ("V03", "Colores", "Mirá el botón principal, los fondos y el texto.", "Botón bordó con texto claro, fondo papel y texto tinta; los detalles en latón."),
  ("V04", "Esquinas rectas", "Mirá tarjetas, campos y botones.", "Tienen esquinas casi rectas, como un empaque."),
  ("V05", "Foco con teclado", "Recorré un formulario con la tecla Tab.", "El elemento activo se marca con un contorno latón."),
  ("V06", "Modo oscuro", "Activá el modo oscuro del sistema.", "El manual y este informe se ven bien. La tienda hoy usa un solo modo claro."),
 ]),
 ("Emails (cuando estén conectados)", [
  ("E01", "Confirmación", "Comprá con una caja con mensaje.", "Llega el email con los productos, el total y el mensaje de la tarjeta."),
  ("E02", "Recordatorio", "Guardá una persona con una fecha que esté a menos de 3 días y esperá a las 9 de la mañana.", "Llega el email «… de Mamá es en 2 días» con un acceso a sugerencias, y no se repite al día siguiente."),
 ]),
]

def manual_pruebas():
    body = '''<section id="como"><h2>Cómo usar este manual</h2>
<ol class="steps"><li>Tené abierta la tienda, el panel (<code>/app</code>) y este manual.</li><li>Seguí los casos en orden. Tildá cada uno cuando funcione; el tilde queda guardado en tu navegador.</li><li>Si algo no se comporta como dice «Esperado», anotá el número del caso, qué hiciste y una captura. Con eso se corrige rápido.</li></ol>
<div class="note">Los puntos de muestra están en la Ciudad de Buenos Aires. Los reales se cargan desde el panel con sus direcciones.</div></section>'''
    body += '''<section id="diseno"><h2>El diseño de la página</h2><p class="intro">Referencia para comparar lo que ves en pantalla. La idea es el aspecto de un empaque de galería: mucho aire, líneas finas, tipografía de contraste alto y un solo color fuerte.</p>
<div class="sw">
<div><i style="background:#F1F2EF"></i><span><b>Papel</b><br>#F1F2EF · fondo</span></div>
<div><i style="background:#14181B"></i><span><b>Tinta</b><br>#14181B · texto</span></div>
<div><i style="background:#6E1F30"></i><span><b>Bordó</b><br>#6E1F30 · acciones</span></div>
<div><i style="background:#9A7F3F"></i><span><b>Latón</b><br>#9A7F3F · detalles y foco</span></div>
<div><i style="background:#E7E9E5"></i><span><b>Piedra</b><br>#E7E9E5 · paneles</span></div>
</div>
''' + table(["Elemento", "Cómo se ve"], [
        ["Logo", "Un lazo de regalo en bordó con el nudo en latón, junto al nombre REGALOS en mayúsculas espaciadas."],
        ["Títulos", "Bodoni Moda, peso medio, con la palabra clave en cursiva bordó (por ejemplo «sin vueltas»)."],
        ["Texto", "Instrument Sans, 16 a 18 px, gris tinta."],
        ["Etiquetas pequeñas", "Mayúsculas espaciadas en latón, como «GALERÍA DE REGALOS»."],
        ["Botón principal", "Relleno bordó, texto claro, esquinas casi rectas. El secundario es solo borde bordó."],
        ["Tarjetas y campos", "Línea fina gris, sin sombras fuertes, esquinas casi rectas."],
        ["Precios", "Pesos argentinos sin centavos, por ejemplo $ 4.500, sin impuestos agregados."],
    ]) + '<p>Los casos V01 a V06 de más abajo verifican este diseño.</p></section>'
    body += '''<section id="datos"><h2>Datos de prueba</h2><p class="intro">Lo que trae el sistema cargado con los datos de muestra.</p>''' + table(["Qué", "Valores"], [
        ["Puntos", "Centro (lunes a sábado, 9 a 20), Norte (todos los días, 10 a 21), Sur (lunes a viernes, 9 a 18)"],
        ["Stock de Chocolate Premium", "Centro 10, Norte 5, Sur 0"],
        ["Cajas", "Chica: 2 productos y 2 extras. Mediana: 3 y 3. Grande: 5 y 4"],
        ["Franjas", "Mañana 10 a 13, Tarde 14 a 17, Noche 18 a 21"],
        ["Envío", "Base $1.500 más $400 por km, hasta 25 km; recargo por dividir $1.000; domingo ×1,3, noche ×1,2, feriado ×1,4. El checkout cobra lo que calcula el motor con la dirección (necesita la clave de Google Maps)."],
        ["Feriados cargados", "8 y 25 de diciembre de 2026, 1 de enero de 2027"],
        ["Pago", "Pago de prueba de Medusa, hasta conectar Mercado Pago"],
    ]) + '</section>'
    toc = [("como", "Cómo usar este manual"), ("diseno", "El diseño de la página"), ("datos", "Datos de prueba")]
    total = 0
    for gi, (group, cases) in enumerate(CASES):
        sid = f"g{gi}"
        toc.append((sid, group))
        rows = ""
        for cid, title, steps, expected in cases:
            total += 1
            rows += f'<label class="case"><input type="checkbox" data-id="{cid}"><span><span class="id">{cid}</span> <b>{esc(title)}</b><br>{esc(steps)}<br><span class="ex"><b>Esperado:</b> {esc(expected)}</span></span></label>'
        body += f'<section id="{sid}"><h2>{esc(group)}</h2>{rows}</section>'
    toc.append(("reporte", "Cómo reportar un problema"))
    body += '<section id="reporte"><h2>Cómo reportar un problema</h2><ul class="list"><li>El número del caso (por ejemplo K02).</li><li>Qué hiciste, paso por paso.</li><li>Qué esperabas y qué pasó.</li><li>Una captura de pantalla y si fue en celular o computadora.</li></ul></section>'
    bar = f'<div class="bar" style="position:sticky"><span id="cnt">0 de {total} casos</span><a href="#como">Inicio</a></div>'
    script = '''<script>(function(){var K="regalos-pruebas",s={};try{s=JSON.parse(localStorage.getItem(K)||"{}")}catch(e){}
var b=document.querySelectorAll("input[data-id]");function c(){var n=0;b.forEach(function(x){if(x.checked)n++});document.getElementById("cnt").textContent=n+" de "+b.length+" casos"}
b.forEach(function(x){x.checked=!!s[x.dataset.id];x.addEventListener("change",function(){s[x.dataset.id]=x.checked;try{localStorage.setItem(K,JSON.stringify(s))}catch(e){}c()})});c()})()</script>'''
    html_ = page("Manual de pruebas", "Para probar la tienda y el panel", f"{total} casos con pasos y resultado esperado, más el diseño de referencia y los datos de prueba. Sirve para probar en la computadora o en el celular.", toc, body, script)
    return html_.replace('<nav class="toc"', bar + '<nav class="toc"', 1)

# ---------------------------------------------------------------- manual de despliegue
def manual_despliegue():
    toc = [("mapa", "Cómo encaja todo"), ("cuentas", "Cuentas que necesitás"), ("supabase", "1. Base de datos"), ("backend", "2. Backend (API y panel)"), ("vercel", "3. Tienda en Vercel"), ("cors", "4. Conectar tienda y backend"), ("fotos", "5. Fotos (Cloudflare R2)"), ("mp", "6. Mercado Pago"), ("resend", "7. Emails (Resend)"), ("todoenvio", "8. Todo Envío"), ("redis", "9. Redis"), ("dominio", "10. Dominio propio"), ("vars", "Todas las variables"), ("golive", "Lista para salir a vender"), ("problemas", "Si algo falla")]
    b = '''<section id="mapa"><h2>Cómo encaja todo</h2><p>Vercel publica solo la tienda. El backend de Medusa es un servidor que tiene que estar siempre encendido y no puede vivir en Vercel; va en Railway o Render. La base va en Supabase (o Neon). Todo se conecta por variables de entorno.</p>
<pre>Clientes ──► Tienda (Vercel) ──┐
                              ├──► Backend + panel (Railway/Render) ──► PostgreSQL (Supabase)
Admin y Guardianes ───────────┘            │
                                           ├──► Fotos (Cloudflare R2)
                                           ├──► Mercado Pago (cobros)
                                           ├──► Resend (emails)
                                           ├──► Redis (Upstash)
                                           └──► Todo Envío (pendiente)</pre>
<div class="note">Vercel: según sus condiciones, el plan Hobby (gratis) es para uso personal y no comercial. Para vender conviene el plan Pro (unos USD 20 por mes). Verificalo al contratar.</div></section>
<section id="cuentas"><h2>Cuentas que necesitás</h2>''' + table(["Servicio", "Para qué", "Costo aprox. por mes (USD)"], [
        ["GitHub", "Guarda el código (ya está en leandroboc/regalos)", "0"],
        ["Vercel", "La tienda", "0 para probar, 20 para vender"],
        ["Render", "Backend y panel", "Plan Starter (7) para arrancar; Standard (25) si hace falta más memoria. El gratis se duerme y no sirve para vender."],
        ["Supabase", "Base de datos", "0 para probar (se pausa tras una semana sin uso); 25 para producción"],
        ["Cloudflare", "Fotos (R2) y dominio", "0 a 5 y unos 10 al año el dominio"],
        ["Mercado Pago", "Cobros", "Sin costo fijo; comisión por venta"],
        ["Resend", "Emails", "0 hasta 3.000 por mes"],
        ["Upstash", "Redis", "0 a 15"],
    ]) + '<p>Son valores aproximados de listas públicas; confirmalos al contratar.</p></section>'
    b += '''<section id="supabase"><h2>1. Base de datos (Supabase)</h2><ol class="steps">
<li>Entrá a supabase.com, registrate y elegí <b>New project</b>: nombre <code>regalos</code>, región South America (São Paulo) y una clave <b>solo con letras y números</b>.</li>
<li>Arriba tocá <b>Connect</b>, elegí la conexión <b>Session pooler</b> (puerto 5432) y copiá la URL; reemplazá <code>[YOUR-PASSWORD]</code> por tu clave. No uses la conexión Direct (solo funciona por IPv6) ni la Transaction pooler (puerto 6543, no sirve para Medusa).</li>
<li>Esa URL es tu <code>DATABASE_URL</code>.</li></ol></section>
<section id="backend"><h2>2. Backend (API y panel)</h2>
<p><b>Primero, tablas y usuario</b> (una sola vez, desde tu computadora con Node 22 y pnpm):</p>
<pre>git clone https://github.com/leandroboc/regalos.git
cd regalos &amp;&amp; pnpm install
cp apps/backend/.env.template apps/backend/.env
# editá apps/backend/.env: DATABASE_URL, DATABASE_SSL=true, REDIS_URL vacío,
# JWT_SECRET y COOKIE_SECRET con frases largas al azar
cd apps/backend
pnpm exec medusa db:migrate
pnpm exec medusa user -e tu@email.com -p una-contraseña</pre>
<p>La migración imprime la <b>clave pública</b> de la tienda (<code>pk_…</code>); copiala. Si la perdés, está en el panel: Configuración > Claves de API publicables. Para empezar sin productos ni puntos de muestra, poné <code>SEED_SAMPLE_DATA=false</code> antes de migrar y cargá todo desde el panel.</p>
<p><b>Después, el servicio</b> (en Render: Web Service desde el repo, o en Railway: New Project desde GitHub):</p>
<ul class="list"><li>Build: <code>corepack enable &amp;&amp; pnpm install --frozen-lockfile &amp;&amp; pnpm --filter @regalos/backend build &amp;&amp; cd apps/backend/.medusa/server &amp;&amp; npm install</code></li>
<li>Start: <code>cd apps/backend/.medusa/server &amp;&amp; npm run start</code></li>
<li>Variable <code>NODE_VERSION=22.22.0</code> y las de la tabla del final.</li>
<li>Comprobá que <code>https://tu-backend/health</code> responda OK y que <code>https://tu-backend/app</code> abra el panel.</li></ul>
<div class="note">El repositorio trae <code>render.yaml</code> con el plan Starter (512 MB, siempre encendido). Si en los logs aparece falta de memoria, pasá a Standard (2 GB). La guía completa está en <code>docs/produccion.md</code>.</div></section>
<section id="vercel"><h2>3. Tienda en Vercel</h2><ol class="steps">
<li>Creá la cuenta en vercel.com y conectá GitHub (con la cuenta dueña del repo o con un fork).</li>
<li><b>Add New > Project</b> y elegí el repo <code>regalos</code>.</li>
<li><b>Root Directory:</b> <code>apps/storefront</code>, con «Include source files outside of the Root Directory» tildado. Framework: Next.js. El comando de instalación lo detecta solo (pnpm).</li>
<li>Cargá las variables de la tienda (tabla del final): <code>NEXT_PUBLIC_MEDUSA_BACKEND_URL</code>, <code>NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY</code>, <code>NEXT_PUBLIC_DEFAULT_REGION=ar</code> y <code>NEXT_PUBLIC_BASE_URL</code>.</li>
<li><b>Deploy.</b> Cada cambio que subas a la rama configurada se publica solo.</li></ol></section>
<section id="cors"><h2>4. Conectar tienda y backend</h2><p>En el backend cargá estas variables con las direcciones reales, sin barra final, y esperá el redeploy:</p>''' + table(["Variable", "Valor"], [
        ["<code>STORE_CORS</code>", "URL de la tienda"],
        ["<code>ADMIN_CORS</code>", "URL del backend"],
        ["<code>AUTH_CORS</code>", "URL de la tienda y del backend, separadas por coma"],
        ["<code>BACKEND_URL</code>", "URL del backend"],
        ["<code>STOREFRONT_URL</code>", "URL de la tienda"],
    ]) + '<p>En Vercel corregí <code>NEXT_PUBLIC_BASE_URL</code> con la URL final y hacé Redeploy.</p></section>'
    b += '''<section id="fotos"><h2>5. Fotos (Cloudflare R2)</h2><div class="note">Obligatorio para vender: sin esto, las fotos que subas se pierden en cada actualización del servidor.</div><ol class="steps">
<li>En Cloudflare: <b>R2 > Create bucket</b> (por ejemplo <code>regalos-fotos</code>).</li>
<li>En el bucket: <b>Settings > Public access</b>, activá el dominio público r2.dev o conectá un dominio propio. Esa dirección es <code>S3_FILE_URL</code>.</li>
<li><b>R2 > Manage API tokens > Create</b>, permiso de lectura y escritura sobre el bucket. Copiá el Access Key ID y el Secret.</li>
<li>El endpoint es <code>https://&lt;ID-de-cuenta&gt;.r2.cloudflarestorage.com</code>.</li>
<li>Cargá en el backend: <code>S3_BUCKET</code>, <code>S3_FILE_URL</code>, <code>S3_ACCESS_KEY_ID</code>, <code>S3_SECRET_ACCESS_KEY</code>, <code>S3_ENDPOINT</code>, <code>S3_REGION=auto</code> y <code>S3_ACL=false</code>.</li>
<li>Probá subiendo una foto a un producto desde el panel y reiniciando el servicio: tiene que seguir ahí.</li></ol></section>
<section id="mp"><h2>6. Mercado Pago</h2><ol class="steps">
<li>En Mercado Pago Developers, <b>Tus integraciones > Crear aplicación</b>, tipo Checkout Pro.</li>
<li>Copiá las credenciales. Para probar usá las de prueba (el access token empieza con <code>TEST-</code>); para vender, las de producción.</li>
<li>En el backend cargá <code>MERCADOPAGO_ACCESS_TOKEN</code>, <code>BACKEND_URL</code> y <code>STOREFRONT_URL</code>.</li>
<li>En la aplicación, sección <b>Webhooks</b>: URL <code>https://tu-backend/hooks/payment/mercadopago_mercadopago</code> y el evento <b>Pagos</b>. Copiá la clave secreta que muestra y cargala como <code>MERCADOPAGO_WEBHOOK_SECRET</code>.</li>
<li>En el panel: <b>Configuración > Regiones > Argentina</b> y agregá <b>Mercado Pago</b> como proveedor de pago. (En una base nueva, si el token ya estaba cargado al migrar, queda hecho.)</li>
<li>Probá con una compra chica de prueba aprobada, una rechazada y una devolución. Pasá a las credenciales de producción recién cuando todo funcione.</li></ol></section>
<section id="resend"><h2>7. Emails (Resend)</h2><ol class="steps">
<li>Creá la cuenta en resend.com y, en <b>Domains</b>, agregá tu dominio. Resend te da registros DNS (SPF y DKIM) para cargar en Cloudflare; esperá a que figure como verificado.</li>
<li><b>API Keys > Create</b> y copiá la clave.</li>
<li>Cargá en el backend <code>RESEND_API_KEY</code> y <code>RESEND_FROM</code> con el formato <code>Regalos &lt;pedidos@tudominio.com&gt;</code>.</li>
<li>Comprá algo: tiene que llegar el email de confirmación. Los recordatorios de fechas usan la misma conexión y salen todos los días a las 9.</li></ol></section>
<section id="todoenvio"><h2>8. Todo Envío</h2><p>Esta conexión todavía no está programada. Para hacerla necesito:</p><ul class="list"><li>La documentación de la API (link, PDF o colección de Postman).</li><li>Credenciales del entorno de prueba.</li><li>Cómo envían hoy: quién lleva el paquete, si retiran en el punto o hay que llevarlo.</li><li>El código postal de cada punto aliado.</li><li>La decisión de si su costo reemplaza la fórmula propia o queda como respaldo (la propuesta es respaldo).</li></ul><p>Con eso se construye el adaptador (cotizar, crear el envío, recibir el estado y guardar el seguimiento), el cotizador en el checkout y la página de seguimiento para el cliente.</p></section>
<section id="redis"><h2>9. Redis</h2><p>Para vender, usá Redis: crea una base en Upstash (o en Railway) y cargá su URL en <code>REDIS_URL</code>. Maneja eventos, tareas programadas y bloqueos. Sin Redis el sistema usa memoria, que alcanza para probar con una sola instancia.</p></section>
<section id="dominio"><h2>10. Dominio propio</h2><ul class="list"><li>Comprá el dominio (en Cloudflare, por ejemplo).</li><li>En Vercel: Project > Settings > Domains, agregá <code>tienda.tudominio.com</code> (o el dominio raíz) y creá el registro DNS que te indica.</li><li>En el servicio del backend, agregá <code>api.tudominio.com</code> con su registro DNS.</li><li>Actualizá <code>STORE_CORS</code>, <code>ADMIN_CORS</code>, <code>AUTH_CORS</code>, <code>BACKEND_URL</code>, <code>STOREFRONT_URL</code> y las dos variables públicas de Vercel con los dominios nuevos.</li></ul></section>
<section id="vars"><h2>Todas las variables</h2><h3>Backend</h3>''' + table(["Variable", "Qué es", "Obligatoria"], [
        ["<code>DATABASE_URL</code>", "Conexión Session pooler de Supabase", "Sí"],
        ["<code>DATABASE_SSL</code>", "<code>true</code> con Supabase o Neon", "Sí, con base administrada"],
        ["<code>JWT_SECRET</code>, <code>COOKIE_SECRET</code>", "Frases largas al azar, distintas de las de ejemplo", "Sí"],
        ["<code>STORE_CORS</code>, <code>ADMIN_CORS</code>, <code>AUTH_CORS</code>", "Direcciones permitidas", "Sí"],
        ["<code>BACKEND_URL</code>, <code>STOREFRONT_URL</code>", "Direcciones públicas", "Sí"],
        ["<code>REDIS_URL</code>", "Redis", "Para vender"],
        ["<code>MERCADOPAGO_ACCESS_TOKEN</code>, <code>MERCADOPAGO_WEBHOOK_SECRET</code>", "Cobros", "Para cobrar"],
        ["<code>RESEND_API_KEY</code>, <code>RESEND_FROM</code>", "Emails y recordatorios", "Para enviar emails"],
        ["<code>S3_BUCKET</code>, <code>S3_FILE_URL</code>, <code>S3_ACCESS_KEY_ID</code>, <code>S3_SECRET_ACCESS_KEY</code>, <code>S3_ENDPOINT</code>, <code>S3_REGION</code>, <code>S3_ACL</code>", "Fotos", "Para vender"],
        ["<code>SEED_SAMPLE_DATA</code>", "<code>false</code> la primera vez para no cargar datos de muestra", "No"],
        ["<code>NODE_VERSION</code>", "<code>22.22.0</code> en Render", "En Render"],
    ]) + '<h3>Tienda (Vercel)</h3>' + table(["Variable", "Qué es", "Obligatoria"], [
        ["<code>NEXT_PUBLIC_MEDUSA_BACKEND_URL</code>", "URL del backend", "Sí"],
        ["<code>NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY</code>", "Clave pública <code>pk_…</code>", "Sí"],
        ["<code>NEXT_PUBLIC_DEFAULT_REGION</code>", "<code>ar</code>", "Sí"],
        ["<code>NEXT_PUBLIC_BASE_URL</code>", "URL de la tienda", "Sí"],
    ]) + '</section>'
    b += '''<section id="golive"><h2>Lista para salir a vender</h2><ul class="list">
<li>☐ Tienda, backend y base publicados y conectados entre sí.</li>
<li>☐ Primer usuario administrador creado y claves secretas propias.</li>
<li>☐ Productos reales con fotos, y fotos guardadas en R2.</li>
<li>☐ Puntos aliados reales cargados, con su stock y horarios.</li>
<li>☐ Tamaños de caja, tarifas y franjas revisadas.</li>
<li>☐ Mercado Pago de producción probado con una compra chica y su devolución.</li>
<li>☐ Emails verificados con tu dominio.</li>
<li>☐ Redis conectado y plan del backend que no se duerma.</li>
<li>☐ Copias de seguridad de la base activadas.</li>
<li>☐ Textos legales: términos, privacidad y botón de arrepentimiento.</li>
<li>☐ Facturación resuelta con tu contador.</li>
<li>☐ Guardianes con su usuario y capacitados con el Manual de pruebas.</li>
<li>☐ Prueba completa con un pedido real de punta a punta.</li></ul></section>
<section id="problemas"><h2>Si algo falla</h2>''' + table(["Síntoma", "Causa probable y solución"], [
        ["La tienda dice que falta la clave pública", "Falta <code>NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY</code> en Vercel. Cargala y hacé Redeploy."],
        ["Error de CORS en el navegador", "Las variables CORS del backend no tienen la URL exacta de la tienda (sin barra final). Corregilas."],
        ["El backend no conecta a la base", "Usá el Session pooler (puerto 5432), con <code>DATABASE_SSL=true</code> y la clave sin símbolos raros."],
        ["Render se queda sin memoria", "Pasá del plan Starter al Standard (2 GB)."],
        ["El deploy falla con \"configuracion de produccion incompleta\"", "El mensaje lista las variables que faltan: cargalas en Render y volvé a desplegar."],
        ["Las fotos desaparecen", "Falta conectar R2 (sección 5)."],
        ["Un pago aprobado no confirma el pedido", "Revisá la URL del webhook y <code>MERCADOPAGO_WEBHOOK_SECRET</code>."],
        ["No llegan emails", "Dominio sin verificar en Resend o <code>RESEND_API_KEY</code> sin cargar."],
        ["El proyecto de Supabase está pausado", "Reactivalo con un clic en su panel."],
    ]) + '</section>'
    return page("Manual de despliegue", "Vercel y todas las conexiones", "Paso a paso para publicar la tienda en Vercel, el backend y la base, y dejar conectados los pagos, los emails, las fotos y los envíos.", toc, b)

# ---------------------------------------------------------------- salida
os.makedirs(OUT, exist_ok=True)
for name, fn in [("manual-sistema.html", manual_sistema), ("manual-pruebas.html", manual_pruebas), ("manual-despliegue.html", manual_despliegue)]:
    open(os.path.join(OUT, name), "w", encoding="utf-8").write(fn())

# Contenido de la ayuda del panel
ts = "// Generado desde docs/manuales (no editar a mano)\nexport type HelpStatus = \"ok\" | \"conectar\" | \"pend\"\nexport type HelpSection = { id: string, title: string, intro: string, items: { title: string, text: string, status: HelpStatus }[] }\n\nexport const HELP_SECTIONS: HelpSection[] = " + json.dumps(
    [{"id": s["id"], "title": s["title"], "intro": s["intro"], "items": [{"title": h, "text": t, "status": st} for h, t, st in s["items"]]} for s in SYSTEM],
    ensure_ascii=False, indent=2) + "\n"
open(os.path.join(OUT, "help-content.ts"), "w", encoding="utf-8").write(ts)
print("ok")
