import { and, eq } from "drizzle-orm"
import { NextRequest, NextResponse } from "next/server"

import { getCartId } from "@lib/data/cookies"
import { syncOrderPayment } from "@server/checkout/payment"
import { db } from "@server/db"
import { order } from "@server/db/schema"

export const dynamic = "force-dynamic"

/**
 * Vuelta desde Mercado Pago. El pedido tiene que ser el del carrito de la
 * cookie, y el pago se consulta a Mercado Pago: los parametros de la URL solo
 * deciden a que pantalla volver.
 */
export async function GET(req: NextRequest) {
  const { origin, searchParams } = req.nextUrl
  const orderId = searchParams.get("order") ?? ""
  const cartId = await getCartId()

  const [row] =
    cartId && /^order_[0-9A-Za-z]+$/.test(orderId)
      ? await db()
          .select({ id: order.id, status: order.status })
          .from(order)
          .where(and(eq(order.id, orderId), eq(order.cartId, cartId)))
      : []
  if (!row) {
    return NextResponse.redirect(`${origin}/ar/cart?error=payment_failed`)
  }

  let status: string = row.status
  if (status === "pending_payment") {
    try {
      const result = await syncOrderPayment(db(), row.id)
      if (result?.outcome === "paid" || result?.outcome === "already_paid") status = "paid"
    } catch (error) {
      console.error("No se pudo consultar el pago al volver de Mercado Pago:", (error as Error).message)
    }
  }
  if (status === "paid") {
    return NextResponse.redirect(`${origin}/ar/order/${row.id}/confirmed`)
  }

  const mpStatus = searchParams.get("status") ?? searchParams.get("collection_status")
  if (mpStatus === "pending" || mpStatus === "in_process") {
    // Efectivo o transferencia: se confirma cuando Mercado Pago avisa que se acredito
    return NextResponse.redirect(`${origin}/ar/cart?error=payment_pending`)
  }
  return NextResponse.redirect(`${origin}/ar/checkout?step=review&error=payment_failed`)
}
