import "server-only"

import { eq } from "drizzle-orm"
import { cookies } from "next/headers"
import { cache } from "react"

import { db } from "../db"
import { customer, staffUser } from "../db/schema"
import { AppError } from "../errors"
import { closeSession, openSession, SESSION_TTL_SECONDS, sessionSubject, type SubjectType } from "./sessions"

const secure = process.env.NODE_ENV === "production"

/**
 * Nombres de las cookies. En produccion llevan el prefijo __Host-: el
 * navegador solo las acepta con Secure, en la raiz y sin dominio, asi que un
 * subdominio no las puede pisar.
 */
export const cookieName = (type: SubjectType) =>
  `${secure ? "__Host-" : ""}rg_${type === "staff" ? "equipo" : "sesion"}`

async function setSessionCookie(type: SubjectType, token: string) {
  ;(await cookies()).set(cookieName(type), token, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS[type],
  })
}

export async function signIn(type: SubjectType, subjectId: string) {
  const { token } = await openSession(db(), type, subjectId)
  await setSessionCookie(type, token)
}

export async function signOut(type: SubjectType) {
  const jar = await cookies()
  await closeSession(db(), jar.get(cookieName(type))?.value)
  jar.set(cookieName(type), "", { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 0 })
}

/** Cliente con sesion abierta, o null. Una sola consulta por pedido de pagina. */
export const currentCustomer = cache(async () => {
  const token = (await cookies()).get(cookieName("customer"))?.value
  const id = await sessionSubject(db(), "customer", token)
  if (!id) return null
  const [row] = await db().select().from(customer).where(eq(customer.id, id))
  return row ?? null
})

/** Persona del equipo con sesion abierta y activa, o null. */
export const currentStaff = cache(async () => {
  const token = (await cookies()).get(cookieName("staff"))?.value
  const id = await sessionSubject(db(), "staff", token)
  if (!id) return null
  const [row] = await db().select().from(staffUser).where(eq(staffUser.id, id))
  return row?.isActive ? row : null
})

export type StaffRole = "admin" | "guardian"

/** Exige alguien del equipo; con roles, exige uno de ellos. Lo usan las acciones y rutas del panel. */
export async function requireStaff(roles: StaffRole[] = ["admin", "guardian"]) {
  const staff = await currentStaff()
  if (!staff) {
    throw new AppError(AppError.Types.UNAUTHORIZED, "Tu sesión venció. Volvé a ingresar.")
  }
  if (!roles.includes(staff.role)) {
    throw new AppError(AppError.Types.NOT_ALLOWED, "No tenés permiso para hacer esto.")
  }
  return staff
}

export async function requireCustomer() {
  const c = await currentCustomer()
  if (!c) {
    throw new AppError(AppError.Types.UNAUTHORIZED, "Ingresá a tu cuenta para seguir.")
  }
  return c
}
