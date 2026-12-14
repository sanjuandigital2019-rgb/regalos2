import { createHash, randomBytes } from "crypto"
import { and, eq, gt, lt } from "drizzle-orm"

import type { DbOrTx } from "../db"
import { session } from "../db/schema"

export type SubjectType = "customer" | "staff"

/** Duracion de las sesiones: el equipo vuelve a ingresar cada dia; los clientes, al mes. */
export const SESSION_TTL_SECONDS: Record<SubjectType, number> = {
  customer: 30 * 24 * 3600,
  staff: 12 * 3600,
}

export const hashToken = (token: string) => createHash("sha256").update(token).digest("base64url")

/** Crea una sesion y devuelve el token para la cookie. La base solo guarda su hash. */
export async function openSession(db: DbOrTx, subjectType: SubjectType, subjectId: string, now = new Date()) {
  const token = randomBytes(32).toString("base64url")
  const expiresAt = new Date(now.getTime() + SESSION_TTL_SECONDS[subjectType] * 1000)
  await db.insert(session).values({ id: hashToken(token), subjectType, subjectId, expiresAt })
  return { token, expiresAt }
}

/** Id de la persona de la sesion, si el token es valido, no vencio y es del tipo pedido. */
export async function sessionSubject(
  db: DbOrTx,
  subjectType: SubjectType,
  token: string | undefined,
  now = new Date()
): Promise<string | null> {
  if (!token || token.length > 100) {
    return null
  }
  const [row] = await db
    .select({ subjectId: session.subjectId })
    .from(session)
    .where(and(eq(session.id, hashToken(token)), eq(session.subjectType, subjectType), gt(session.expiresAt, now)))
  return row?.subjectId ?? null
}

export async function closeSession(db: DbOrTx, token: string | undefined): Promise<void> {
  if (token) {
    await db.delete(session).where(eq(session.id, hashToken(token)))
  }
}

/** Cierra todas las sesiones de una persona (al cambiar la contrasena o desactivar a alguien del equipo). */
export async function closeAllSessions(db: DbOrTx, subjectType: SubjectType, subjectId: string): Promise<void> {
  await db.delete(session).where(and(eq(session.subjectType, subjectType), eq(session.subjectId, subjectId)))
}

export async function pruneSessions(db: DbOrTx, now = new Date()): Promise<void> {
  await db.delete(session).where(lt(session.expiresAt, now))
}
