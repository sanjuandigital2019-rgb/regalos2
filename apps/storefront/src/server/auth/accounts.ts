import { createHash, randomBytes } from "crypto"
import { and, eq, gt, isNull } from "drizzle-orm"

import type { DbOrTx } from "../db"
import { authToken, customer, staffUser } from "../db/schema"
import { renderPasswordReset } from "../domain/email/templates"
import { sendEmail } from "../email/send"
import { AppError } from "../errors"
import { newId } from "../ids"
import { hit } from "../rate-limit"
import { dummyHash, hashPassword, passwordProblem, verifyPassword } from "./password"
import { closeAllSessions, type SubjectType } from "./sessions"

export const normalizeEmail = (email: string) => email.trim().toLowerCase()

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export const validEmail = (email: string) => email.length <= 254 && EMAIL_RE.test(email)

const clean = (text: unknown, max = 100) => (typeof text === "string" ? text.trim().slice(0, max) : "")

const TOO_MANY = () =>
  new AppError(AppError.Types.NOT_ALLOWED, "Hiciste demasiados intentos. Esperá unos minutos y probá de nuevo.")

/** Limites de intentos de ingreso: por IP y por cuenta, en ventanas de 15 minutos. */
export const LOGIN_LIMITS = { perIp: 30, perAccount: 8, windowSeconds: 15 * 60 }

async function checkLoginLimits(db: DbOrTx, scope: string, email: string, ip: string) {
  const byIp = await hit(db, `login:${scope}:ip:${ip}`, LOGIN_LIMITS.perIp, LOGIN_LIMITS.windowSeconds)
  const byAccount = await hit(db, `login:${scope}:email:${email}`, LOGIN_LIMITS.perAccount, LOGIN_LIMITS.windowSeconds)
  if (!byIp || !byAccount) {
    throw TOO_MANY()
  }
}

export type RegisterInput = { email: string; password: string; firstName?: string; lastName?: string; phone?: string }

export async function registerCustomer(db: DbOrTx, input: RegisterInput, ip: string) {
  const email = normalizeEmail(input.email)
  if (!validEmail(email)) {
    throw new AppError(AppError.Types.INVALID_DATA, "Revisá el email.")
  }
  const problem = passwordProblem(input.password)
  if (problem) {
    throw new AppError(AppError.Types.INVALID_DATA, problem)
  }
  if (!(await hit(db, `register:ip:${ip}`, 10, 3600))) {
    throw TOO_MANY()
  }
  const [existing] = await db.select({ id: customer.id }).from(customer).where(eq(customer.email, email))
  if (existing) {
    throw new AppError(
      AppError.Types.CONFLICT,
      "Ya hay una cuenta con ese email. Ingresá, o pedí una contraseña nueva si no la recordás."
    )
  }
  const [created] = await db
    .insert(customer)
    .values({
      id: newId("cus"),
      email,
      firstName: clean(input.firstName),
      lastName: clean(input.lastName),
      phone: clean(input.phone, 30) || null,
      passwordHash: await hashPassword(input.password),
    })
    .returning()
  return created
}

/** Devuelve el cliente si el email y la contrasena coinciden. Tarda lo mismo si la cuenta no existe. */
export async function authenticateCustomer(db: DbOrTx, emailInput: string, password: string, ip: string) {
  const email = normalizeEmail(emailInput)
  await checkLoginLimits(db, "customer", email, ip)
  const [row] = await db.select().from(customer).where(eq(customer.email, email))
  const ok = await verifyPassword(password, row?.passwordHash ?? (await dummyHash()))
  if (!row || !row.passwordHash || !ok) {
    throw new AppError(AppError.Types.UNAUTHORIZED, "El email o la contraseña no coinciden.")
  }
  return row
}

export async function authenticateStaff(db: DbOrTx, emailInput: string, password: string, ip: string) {
  const email = normalizeEmail(emailInput)
  await checkLoginLimits(db, "staff", email, ip)
  const [row] = await db.select().from(staffUser).where(eq(staffUser.email, email))
  const ok = await verifyPassword(password, row?.passwordHash ?? (await dummyHash()))
  if (!row || !ok || !row.isActive) {
    throw new AppError(AppError.Types.UNAUTHORIZED, "El email o la contraseña no coinciden.")
  }
  return row
}

export const RESET_MINUTES = 30

const tokenHash = (token: string) => createHash("sha256").update(token).digest("base64url")

/**
 * Manda el link para elegir una contrasena nueva. Responde igual exista o no
 * la cuenta, para no revelar que emails estan registrados.
 */
export async function requestPasswordReset(
  db: DbOrTx,
  subjectType: SubjectType,
  emailInput: string,
  ip: string,
  resetUrl: (token: string) => string
): Promise<void> {
  const email = normalizeEmail(emailInput)
  if (!validEmail(email)) {
    throw new AppError(AppError.Types.INVALID_DATA, "Revisá el email.")
  }
  const okIp = await hit(db, `reset:ip:${ip}`, 10, 3600)
  const okEmail = await hit(db, `reset:${subjectType}:${email}`, 3, 3600)
  if (!okIp || !okEmail) {
    throw TOO_MANY()
  }
  const table = subjectType === "staff" ? staffUser : customer
  const [row] = await db.select({ id: table.id }).from(table).where(eq(table.email, email))
  if (!row) {
    return
  }
  const token = randomBytes(32).toString("base64url")
  await db.insert(authToken).values({
    id: tokenHash(token),
    kind: "password_reset",
    subjectType,
    subjectId: row.id,
    expiresAt: new Date(Date.now() + RESET_MINUTES * 60_000),
  })
  await sendEmail(email, renderPasswordReset({ url: resetUrl(token), minutes: RESET_MINUTES }))
}

/** Cambia la contrasena con el token del email. El token sirve una vez y cierra las demas sesiones. */
export async function resetPassword(db: DbOrTx, subjectType: SubjectType, token: string, password: string) {
  const problem = passwordProblem(password)
  if (problem) {
    throw new AppError(AppError.Types.INVALID_DATA, problem)
  }
  const [row] = await db
    .update(authToken)
    .set({ usedAt: new Date() })
    .where(
      and(
        eq(authToken.id, tokenHash(token ?? "")),
        eq(authToken.kind, "password_reset"),
        eq(authToken.subjectType, subjectType),
        isNull(authToken.usedAt),
        gt(authToken.expiresAt, new Date())
      )
    )
    .returning({ subjectId: authToken.subjectId })
  if (!row) {
    throw new AppError(AppError.Types.INVALID_DATA, "El link venció o ya se usó. Pedí uno nuevo.")
  }
  const passwordHash = await hashPassword(password)
  if (subjectType === "staff") {
    await db.update(staffUser).set({ passwordHash }).where(eq(staffUser.id, row.subjectId))
  } else {
    await db.update(customer).set({ passwordHash }).where(eq(customer.id, row.subjectId))
  }
  await closeAllSessions(db, subjectType, row.subjectId)
  return row.subjectId
}

/** Cambio de contrasena desde la cuenta: pide la actual (si tiene una). */
export async function changeCustomerPassword(db: DbOrTx, customerId: string, current: string, next: string) {
  const problem = passwordProblem(next)
  if (problem) {
    throw new AppError(AppError.Types.INVALID_DATA, problem)
  }
  const [row] = await db.select().from(customer).where(eq(customer.id, customerId))
  if (!row) {
    throw new AppError(AppError.Types.NOT_FOUND, "No encontramos tu cuenta.")
  }
  if (row.passwordHash && !(await verifyPassword(current, row.passwordHash))) {
    throw new AppError(AppError.Types.INVALID_DATA, "La contraseña actual no coincide.")
  }
  await db
    .update(customer)
    .set({ passwordHash: await hashPassword(next) })
    .where(eq(customer.id, customerId))
}
