# Despliegue: cómo se publica y cómo se usa

**Es una plataforma web, no una app para descargar.** La v1 son tres pantallas dentro del mismo sistema, todas en el navegador:

| Quién | Qué usa | Dónde |
| --- | --- | --- |
| Clientes | La tienda web (responsive, pensada primero para el celular) | `tienda.tudominio.com` |
| Administración | El panel de Medusa con las secciones propias (productos, puntos, stock, pedidos) | `api.tudominio.com/app` |
| Guardianes | La sección **Entregas** del mismo panel, pensada para el celular | `api.tudominio.com/app/entregas` |

Por qué web y no APK en esta etapa: es un solo desarrollo que anda en cualquier celular y computadora, no depende de la aprobación de Google o Apple, y cada cambio llega a todos al instante. Los Guardianes pueden abrir el panel y usar "Agregar a la pantalla de inicio" del navegador para tenerlo como un ícono. Una app nativa (APK e iOS) queda para la fase 2: se construye sobre la misma API, sin rehacer nada.

## Arquitectura de producción

```text
Clientes ──► Tienda (Next.js) ──┐
                                ├──► API + Admin (Medusa) ──► PostgreSQL
Administración y Guardianes ────┘            │ ▲
                                             │ └── Redis (eventos, tareas, bloqueos)
                                             ├──► Bucket S3 / R2 (fotos)
                                             ├──► Mercado Pago (cobros y avisos)
                                             └──► Resend (emails)
```

## Dónde publicar cada pieza

| Pieza | Opción recomendada | Alternativa | Costo aprox. por mes (USD) |
| --- | --- | --- | --- |
| Tienda (`apps/storefront`) | Vercel (Pro para uso comercial) | Render | 0–20 |
| API y admin (`apps/backend`) | Render (plan Starter, con `render.yaml`) | Railway, Fly.io o un VPS | 7–25 |
| PostgreSQL | Supabase o Neon, con backups diarios | La de tu hosting | 0–25 |
| Redis | Upstash | Render Key Value | 0–10 |
| Fotos | Cloudflare R2 (S3 compatible) | AWS S3 | 0–5 |
| Dominio y DNS | Cloudflare | — | ~1 |
| Emails | Resend | — | 0–20 |

Son valores aproximados de listas públicas; se confirman al contratar. Sumados dan entre 20 y 130 por mes al arrancar.

## Pasos para el despliegue

La guía completa, con cada cuenta, clave, registro DNS y variable, está en [produccion.md](produccion.md). El backend se publica en Render con `render.yaml` y no arranca si falta alguna variable de producción.

## Cómo trabaja un Guardián

1. Entra al panel desde el celular (`api.tudominio.com/app`) con su usuario y abre **Entregas**.
2. Le llega un aviso en la campana por cada pedido nuevo, con el punto de retiro. La lista se actualiza sola cada 30 segundos.
3. Abre la ficha: ve qué preparar (cajas con su contenido y el mensaje de la tarjeta), dónde retirar, a dónde llevar (con mapa y llamada con un toque) y las instrucciones.
4. Toca **Tomar entrega** y avanza con un botón por paso: preparar, listo para retirar, enviado (pide la mensajería, el link de seguimiento y el costo real) y entregado.
5. Si algo sale mal toca **Hubo un problema** y cuenta qué pasó; avisa a los demás y, al resolverlo, vuelve al paso en que estaba.

Cada usuario del panel es un Guardián o un administrador. El Guardián solo ve y usa Entregas; el resto del panel le queda cerrado también desde la API.
