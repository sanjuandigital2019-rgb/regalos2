"""Hoja de marca de RegalarIA. Uso: python docs/marca/build_marca.py
Toma los SVG de apps/storefront/public/brand y arma docs/marca/marca-regalaria.html."""
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BRAND = os.path.join(ROOT, "apps", "storefront", "public", "brand")
PRODUCTS = os.path.join(ROOT, "apps", "storefront", "public", "productos")


def svg(name, folder=BRAND, width=None):
    s = open(os.path.join(folder, name), encoding="utf-8").read()
    # Se quita el tamaño fijo solo de la etiqueta <svg>, no de sus figuras
    s = re.sub(r"<svg[^>]*>", lambda m: re.sub(r'\s(width|height)="\d+"', "", m.group(0)), s, count=1)
    # Cada SVG va dentro de la misma pagina: sus ids tienen que ser unicos
    prefix = re.sub(r"\W", "", name)
    s = re.sub(r'id="([^"]+)"', rf'id="{prefix}-\1"', s)
    s = re.sub(r'url\(#([^)]+)\)', rf'url(#{prefix}-\1)', s)
    s = re.sub(r'href="#([^"]+)"', rf'href="#{prefix}-\1"', s)
    if width:
        s = s.replace("<svg ", f'<svg style="width:{width};height:auto;display:block" ', 1)
    return s


COLORS = [
    ("Verde RegalarIA", "#1e6b45", "Marca, botones, «IA»"),
    ("Verde profundo", "#154f33", "Fondos oscuros, hover"),
    ("Verde suave", "#e3efe5", "Fondos de tarjetas"),
    ("Coral", "#ef7b5a", "La chispa: detalles y acentos"),
    ("Papel", "#f5f7f2", "Fondo general"),
    ("Tinta", "#13201a", "Textos"),
]

colors = "".join(
    f'<div class="sw"><i style="background:{c}"></i><b>{n}</b><code>{c}</code><span>{u}</span></div>'
    for n, c, u in COLORS
)
products = "".join(
    f'<div class="pr">{svg(f, PRODUCTS, "100%")}</div>'
    for f in ["chocolate-premium.svg", "vino-malbec-reserva.svg", "caja-regalo-mediana.svg", "suculenta-maceta.svg"]
)

html = f"""<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Marca RegalarIA</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Outfit:wght@500;600;700;800&family=Instrument+Sans:wght@400;500;600&display=swap">
<style>
:root{{--g:#1e6b45;--gd:#154f33;--gs:#e3efe5;--c:#ef7b5a;--p:#f5f7f2;--i:#13201a;--m:#56635c;--l:#d5ddd3}}
*{{box-sizing:border-box}}
body{{margin:0;background:var(--p);color:var(--i);font-family:"Instrument Sans",system-ui,sans-serif;line-height:1.55;padding:0 16px}}
.wrap{{max-width:960px;margin:0 auto;padding:28px 0 64px}}
h1,h2,h3{{font-family:Outfit,system-ui,sans-serif;letter-spacing:-.02em;margin:0}}
h1{{font-size:clamp(36px,7vw,60px);font-weight:800}} h1 b{{color:var(--g)}}
h2{{font-size:28px;font-weight:700;margin-bottom:12px}}
.lead{{font-size:19px;color:var(--m);max-width:60ch;margin:10px 0 0}}
section{{padding:34px 0;border-top:1px solid var(--l)}}
.card{{background:#fff;border-radius:20px;padding:28px;display:flex;align-items:center;justify-content:center}}
.grid{{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(200px,1fr))}}
.cap{{font-size:14px;color:var(--m);margin-top:8px}}
.dark{{background:var(--gd)}}
.sw{{background:#fff;border-radius:16px;overflow:hidden;display:flex;flex-direction:column}}
.sw i{{height:72px}} .sw b{{padding:10px 14px 0;font-family:Outfit,sans-serif}} .sw code{{padding:0 14px;color:var(--m);font-size:13px}} .sw span{{padding:4px 14px 14px;font-size:14px;color:var(--m)}}
.slogan{{font-family:Outfit,sans-serif;font-size:clamp(28px,5vw,44px);font-weight:700;letter-spacing:-.02em;line-height:1.1}}
.slogan span{{color:var(--g)}}
ul{{padding-left:20px}} li{{margin:4px 0}}
.pr{{border-radius:16px;overflow:hidden}}
.small{{display:flex;gap:18px;align-items:end;flex-wrap:wrap}}
</style></head><body><div class="wrap">
<h1>Regalar<b>IA</b></h1>
<p class="lead">Hoja de marca: logo, colores, eslogan y cómo usarlos. El nombre se lee <b>«Regalar + IA»</b> y también <b>«regalaría»</b>, la pregunta que resuelve la plataforma.</p>

<section><h2>Logo principal</h2>
<div class="card" style="padding:40px">{svg("regalaria-logo.svg", width="min(560px,100%)")}</div>
<p class="cap">Moño de regalo con una chispa en el nudo: el regalo y la inteligencia que ayuda a elegirlo. La chispa coral es el único color cálido del logo y se usa con cuidado, como un detalle.</p></section>

<section><h2>Ícono, app y sello</h2>
<div class="grid">
<div><div class="card">{svg("regalaria-icono.svg", width="140px")}</div><p class="cap">Ícono suelto: para fondos claros.</p></div>
<div><div class="card">{svg("regalaria-app.svg", width="140px")}</div><p class="cap">Ícono de app, pestaña del navegador y foto de perfil.</p></div>
<div><div class="card">{svg("regalaria-sello.svg", width="180px")}</div><p class="cap">Sello para cajas, stickers y tarjetas.</p></div>
</div>
<div class="card" style="margin-top:16px"><div class="small">{svg("regalaria-app.svg", width="64px")}{svg("regalaria-app.svg", width="40px")}{svg("regalaria-app.svg", width="24px")}{svg("regalaria-app.svg", width="16px")}</div></div>
<p class="cap">Se sigue leyendo en 16 píxeles, el tamaño de la pestaña del navegador.</p></section>

<section><h2>Eslogan</h2>
<p class="slogan">Regalar bien, <span>sin complicaciones.</span></p>
<p class="cap">Frase de apoyo: «Regalos con inteligencia». Va como bajada o etiqueta, nunca en lugar del eslogan: el eslogan habla del beneficio, la frase de apoyo explica cómo.</p></section>

<section><h2>Colores</h2><div class="grid">{colors}</div></section>

<section><h2>Tipografías</h2>
<div class="grid">
<div class="card" style="flex-direction:column;align-items:flex-start"><span style="font-family:Outfit;font-weight:700;font-size:40px">Outfit</span><p class="cap">Títulos y logo. Redondeada, moderna y cálida.</p></div>
<div class="card" style="flex-direction:column;align-items:flex-start"><span style="font-size:32px">Instrument Sans</span><p class="cap">Textos. Clara y legible en el celular.</p></div>
</div><p class="cap">Las dos son gratuitas (Google Fonts).</p></section>

<section><h2>Ilustraciones de productos</h2><div class="grid">{products}</div>
<p class="cap">Ilustraciones de muestra con los colores de la marca. Se reemplazan por fotos reales desde el panel.</p></section>

<section><h2>Cómo usarla</h2><ul>
<li>El «IA» va siempre en verde y más marcado: es lo que permite leer «regalaría».</li>
<li>Se escribe <b>RegalarIA</b>, junto, con «IA» en mayúsculas.</li>
<li>Sobre fondos oscuros, usar el ícono de app o el sello.</li>
<li>Dejar aire alrededor del logo: como mínimo, el ancho de la chispa.</li>
<li>No deformar, no cambiar colores, no agregar sombras ni efectos.</li>
<li>Tono de los textos: cálido y directo, de vos, sin insistir. La marca se gana por lo bien que funciona, no por lo que promete.</li>
</ul></section>
</div></body></html>
"""
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "marca-regalaria.html")
open(out, "w", encoding="utf-8").write(html)
print("ok", out)
