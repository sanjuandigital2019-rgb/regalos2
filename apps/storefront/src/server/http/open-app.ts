import { NextRequest, NextResponse } from "next/server"

/** Identificador de la app en Google Play (apps/android). */
export const ANDROID_PACKAGE = "com.regalaria.app"

const escapeHtml = (v: string) =>
  v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

/**
 * La app abre Mercado Pago y Google en el navegador del telefono. Al volver, la
 * sesion esta en la app y no en el navegador: si Android no la abrio solo, esta
 * pagina ofrece un boton que sigue ahi con la misma direccion. Devuelve null
 * cuando no corresponde (computadora, o ya se esta dentro de la app).
 */
export function openAppPage(req: NextRequest, browserPath: string): NextResponse | null {
  const agent = req.headers.get("user-agent") ?? ""
  if (!/Android/i.test(agent) || agent.includes("RegalarIA-Android/")) return null
  const { host, pathname, search } = req.nextUrl
  const target = `intent://${host}${pathname}${search}#Intent;scheme=https;package=${ANDROID_PACKAGE};end`
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Volvé a RegalarIA</title><style>body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;padding:24px;box-sizing:border-box;background:#4e023f;color:#f5e6d2;font-family:sans-serif;text-align:center}h1{font-size:24px;margin:0}a{color:#f5e6d2}a.b{background:#fec203;color:#4e023f;font-weight:700;text-decoration:none;padding:16px 28px;border-radius:999px}</style></head><body><h1>Ya casi está</h1><p>Volvé a la app para terminar.</p><a class="b" href="${escapeHtml(
    target
  )}">Volver a la app</a><a href="${escapeHtml(browserPath)}">Seguir en el navegador</a></body></html>`
  return new NextResponse(html, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  })
}
