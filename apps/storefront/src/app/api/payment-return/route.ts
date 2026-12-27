import { and, eq, or } from "drizzle-orm"
import { NextRequest, NextResponse } from "next/server"

import { getCartId } from "@lib/data/cookies"
import { currentCustomer } from "@server/auth/current"
import { confirmReturn } from "@server/checkout/payment"
import { db } from "@server/db"
import { order } from "@server/db/schema"

export const dynamic = "force-dynamic"

/**
 * Vuelta desde Mercado Pago. El pedido tiene que ser el del carrito de la
 * cookie o de la cuenta abierta (la app de Mercado Pago puede volver en otra
 * pestana), y el pago se consulta a Mercado Pago: los parametros de la URL solo
 * deciden a que pantalla volver.
 */
export async function GET(req: NextRequest) {
  const { origin, searchParams } = req.nextUrl
  const orderId = searchParams.get("order") ?? ""
  const [cartId, customer] = await Promise.all([getCartId(), currentCustomer()])
  const owner = [
    cartId ? eq(order.cartId, cartId) : undefined,
    customer ? eq(order.customerId, customer.id) : undefined,
  ].filter((c) => c !== undefined)

  const [row] =
    owner.length && /^order_[0-9A-Za-z]+$/.test(orderId)
      ? await db()
          .select({ id: order.id, status: order.status })
          .from(order)
          .where(and(eq(order.id, orderId), or(...owner)))
      : []
  if (!row) {
    return NextResponse.redirect(`${origin}/ar/cart?error=payment_unknown`)
  }

  let status: string = row.status
  let refunded = false
  if (status !== "paid" && status !== "refunded") {
    // Tambien si vencio mientras pagaba: con stock se recupera, sin stock se devuelve
    try {
      const result = await confirmReturn(
        db(),
        row.id,
        searchParams.get("payment_id") ?? searchParams.get("collection_id")
      )
      refunded = result?.outcome === "refund_needed"
      if (result?.outcome === "paid" || result?.outcome === "already_paid") status = "paid"
    } catch (error) {
      console.error("No se pudo consultar el pago al volver de Mercado Pago:", (error as Error).message)
    }
  }
  if (status === "paid") {
    return NextResponse.redirect(`${origin}/ar/order/${row.id}/confirmed`)
  }

  if (refunded || status === "refunded") {
    return NextResponse.redirect(`${origin}/ar/cart?error=payment_refunded`)
  }

  const mpStatus = searchParams.get("status") ?? searchParams.get("collection_status")
  if (mpStatus === "approved" || mpStatus === "pending" || mpStatus === "in_process") {
    // Todavia sin confirmar de nuestro lado: se completa cuando llega el aviso. Nunca se dice que fallo
    return NextResponse.redirect(`${origin}/ar/cart?error=payment_pending`)
  }
  return NextResponse.redirect(`${origin}/ar/checkout?step=review&error=payment_failed`)
}
