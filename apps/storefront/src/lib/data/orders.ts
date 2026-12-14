"use server"

import { currentCustomer } from "@server/auth/current"
import { db } from "@server/db"
import { orderForViewer, ordersForCustomer } from "@server/store/orders"
import { getCartId } from "./cookies"

/** Un pedido del cliente (o del carrito de esta compra sin cuenta). */
export async function retrieveOrder(id: string) {
  const customer = await currentCustomer()
  return orderForViewer(db(), id, { customerId: customer?.id ?? null, cartId: (await getCartId()) ?? null })
}

export async function listOrders(limit = 20, offset = 0) {
  const customer = await currentCustomer()
  if (!customer) return null
  return ordersForCustomer(db(), customer.id, limit, offset)
}
