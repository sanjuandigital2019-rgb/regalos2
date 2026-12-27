import { NextRequest, NextResponse } from "next/server"

import { handleMpNotification } from "@server/checkout/payment"
import { db } from "@server/db"

export const dynamic = "force-dynamic"

/**
 * Aviso de pago de Mercado Pago. Se verifica la firma y el pago se consulta a
 * la API; el cuerpo no se usa para decidir nada.
 */
export async function POST(req: NextRequest) {
  const params = req.nextUrl.searchParams
  let body: { data?: { id?: unknown }; type?: unknown } = {}
  try {
    body = await req.json()
  } catch {
    // Algunos avisos vienen sin cuerpo: alcanza con la URL
  }
  const dataId =
    params.get("data.id") ??
    // Formato anterior (IPN): ?topic=payment&id=123
    params.get("id") ??
    (body.data?.id != null ? String(body.data.id) : null)
  const type = params.get("type") ?? params.get("topic") ?? (typeof body.type === "string" ? body.type : null)
  try {
    const { status } = await handleMpNotification(db(), {
      dataId,
      type,
      signature: req.headers.get("x-signature") ?? undefined,
      pedido: params.get("pedido"),
      firma: params.get("firma"),
      requestId: req.headers.get("x-request-id") ?? undefined,
    })
    return new NextResponse(null, { status })
  } catch (error) {
    // Mercado Pago reintenta si no respondemos 2xx
    console.error("Error al procesar el aviso de Mercado Pago:", (error as Error).message)
    return new NextResponse(null, { status: 500 })
  }
}
