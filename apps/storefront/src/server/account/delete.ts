import { and, eq, isNull } from "drizzle-orm"

import { closeAllSessions } from "../auth/sessions"
import type { DbOrTx } from "../db"
import * as s from "../db/schema"

/**
 * Borra la cuenta con sus direcciones, personas, fechas y sesiones. Los pedidos
 * quedan sin cuenta: hacen falta para entregarlos, devolver el dinero y la
 * contabilidad.
 */
export async function deleteCustomer(db: DbOrTx, customerId: string) {
  await db.transaction(async (tx) => {
    await closeAllSessions(tx, "customer", customerId)
    await tx
      .delete(s.authToken)
      .where(and(eq(s.authToken.subjectType, "customer"), eq(s.authToken.subjectId, customerId)))
    // Carritos sin comprar: se vacian de datos personales
    await tx
      .update(s.cart)
      .set({ email: null, delivery: {} })
      .where(and(eq(s.cart.customerId, customerId), isNull(s.cart.completedAt)))
    await tx.delete(s.customer).where(eq(s.customer.id, customerId))
  })
}
