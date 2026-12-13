import { placeOrder } from "@lib/data/cart"
import { getCartId } from "@lib/data/cookies"
import { unstable_rethrow } from "next/navigation"
import { NextRequest, NextResponse } from "next/server"

/**
 * Vuelta desde Mercado Pago. El carrito es el de la cookie (nunca uno que venga
 * en la URL) y el pago se verifica del lado del backend al completar la compra:
 * los parametros de la URL solo deciden a que pantalla volver.
 */
export async function GET(req: NextRequest) {
  const { origin, searchParams } = req.nextUrl

  // Sin pais en la ruta, el middleware resuelve la region y lo agrega
  const country = searchParams.get("country_code")
  const prefix = country && /^[a-z]{2}$/.test(country) ? `/${country}` : ""

  const isMercadoPago =
    searchParams.get("preference_id") || searchParams.get("external_reference")
  const cartId = await getCartId()

  if (!isMercadoPago || !cartId) {
    return NextResponse.redirect(`${origin}${prefix}/cart?error=payment_failed`)
  }

  const status =
    searchParams.get("status") ?? searchParams.get("collection_status")
  if (status === "failure" || status === "rejected" || status === "null") {
    return NextResponse.redirect(
      `${origin}${prefix}/checkout?step=payment&error=payment_failed`
    )
  }

  try {
    // Si la compra se completa, placeOrder redirige a la confirmacion del pedido
    await placeOrder(cartId)
  } catch (error) {
    unstable_rethrow(error)
    // Pago pendiente (efectivo o transferencia): el pedido se confirma cuando
    // Mercado Pago avisa que se acredito.
    return NextResponse.redirect(`${origin}${prefix}/cart?error=payment_pending`)
  }
  return NextResponse.redirect(`${origin}${prefix}/cart?error=order_failed`)
}
