import { eq, sql } from "drizzle-orm"

import { authToken, customer, staffUser } from "../../db/schema"
import { db, resetDb } from "../../testing/db"
import {
  authenticateCustomer,
  authenticateStaff,
  registerCustomer,
  requestPasswordReset,
  resetPassword,
} from "../accounts"
import { customerFromGoogle } from "../google"
import { hashPassword } from "../password"
import { openSession, sessionSubject } from "../sessions"

const PASSWORD = "una-clave-larga-1"

beforeEach(resetDb)

describe("todas las tablas", () => {
  it("tienen RLS activado, así la Data API de Supabase no ve nada", async () => {
    const { rows } = await db().execute<{ tablename: string }>(
      sql`select tablename from pg_tables where schemaname = 'public' and not rowsecurity`
    )
    expect(rows.map((r) => r.tablename)).toEqual([])
  })
})

describe("cuentas de clientes", () => {
  it("registra, ingresa y rechaza la contraseña equivocada con el mismo mensaje", async () => {
    const created = await registerCustomer(
      db(),
      { email: "  Ana@Mail.com ", password: PASSWORD, firstName: "Ana" },
      "1.1.1.1"
    )
    expect(created.email).toBe("ana@mail.com")
    expect(created.passwordHash).not.toContain(PASSWORD)

    const logged = await authenticateCustomer(db(), "ana@mail.com", PASSWORD, "1.1.1.1")
    expect(logged.id).toBe(created.id)

    await expect(authenticateCustomer(db(), "ana@mail.com", "otra-clave-larga", "1.1.1.1")).rejects.toThrow(
      "El email o la contraseña no coinciden."
    )
    await expect(authenticateCustomer(db(), "nadie@mail.com", PASSWORD, "1.1.1.1")).rejects.toThrow(
      "El email o la contraseña no coinciden."
    )
  })

  it("no deja registrar dos veces el mismo email ni contraseñas cortas", async () => {
    await registerCustomer(db(), { email: "ana@mail.com", password: PASSWORD }, "1.1.1.1")
    await expect(registerCustomer(db(), { email: "ANA@mail.com", password: PASSWORD }, "1.1.1.1")).rejects.toThrow(
      "Ya hay una cuenta"
    )
    await expect(registerCustomer(db(), { email: "b@mail.com", password: "corta" }, "1.1.1.1")).rejects.toThrow(
      "al menos 10"
    )
  })

  it("corta los intentos repetidos sobre una misma cuenta", async () => {
    await registerCustomer(db(), { email: "ana@mail.com", password: PASSWORD }, "1.1.1.1")
    for (let i = 0; i < 8; i++) {
      await authenticateCustomer(db(), "ana@mail.com", "mal-mal-mal-mal", `9.9.9.${i}`).catch(() => {})
    }
    await expect(authenticateCustomer(db(), "ana@mail.com", PASSWORD, "9.9.9.99")).rejects.toThrow(
      "demasiados intentos"
    )
  })

  it("cambia la contraseña con el link una sola vez y cierra las sesiones", async () => {
    const c = await registerCustomer(db(), { email: "ana@mail.com", password: PASSWORD }, "1.1.1.1")
    const { token: sessionToken } = await openSession(db(), "customer", c.id)
    let link = ""
    await requestPasswordReset(db(), "customer", "ana@mail.com", "1.1.1.1", (t) => (link = t))
    expect(link).not.toBe("")
    const stored = await db().select().from(authToken)
    expect(stored[0].id).not.toBe(link)

    await resetPassword(db(), "customer", link, "nueva-clave-segura")
    await expect(resetPassword(db(), "customer", link, "otra-clave-segura")).rejects.toThrow("venció o ya se usó")
    expect(await sessionSubject(db(), "customer", sessionToken)).toBeNull()
    await authenticateCustomer(db(), "ana@mail.com", "nueva-clave-segura", "1.1.1.1")
  })

  it("no revela si un email no está registrado al pedir el link", async () => {
    let called = false
    await requestPasswordReset(db(), "customer", "nadie@mail.com", "1.1.1.1", () => {
      called = true
      return ""
    })
    expect(called).toBe(false)
  })
})

describe("sesiones", () => {
  it("una sesión de cliente no sirve para el panel", async () => {
    const { token } = await openSession(db(), "customer", "cus_1")
    expect(await sessionSubject(db(), "customer", token)).toBe("cus_1")
    expect(await sessionSubject(db(), "staff", token)).toBeNull()
    expect(await sessionSubject(db(), "customer", "inventado")).toBeNull()
  })

  it("vence", async () => {
    const past = new Date(Date.now() - 31 * 86_400_000)
    const { token } = await openSession(db(), "customer", "cus_1", past)
    expect(await sessionSubject(db(), "customer", token)).toBeNull()
  })
})

describe("equipo", () => {
  it("alguien desactivado no puede ingresar", async () => {
    await db()
      .insert(staffUser)
      .values({ id: "staff_1", email: "g@regalaria.com", passwordHash: await hashPassword(PASSWORD) })
    await authenticateStaff(db(), "g@regalaria.com", PASSWORD, "1.1.1.1")
    await db().update(staffUser).set({ isActive: false }).where(eq(staffUser.id, "staff_1"))
    await expect(authenticateStaff(db(), "g@regalaria.com", PASSWORD, "1.1.1.1")).rejects.toThrow("no coinciden")
  })
})

describe("Google", () => {
  const claims = {
    iss: "https://accounts.google.com",
    aud: "x",
    exp: 0,
    sub: "g-123",
    email: "Ana@Mail.com",
    email_verified: true,
    given_name: "Ana",
  }

  it("vincula la cuenta existente por email y después la encuentra por Google", async () => {
    const c = await registerCustomer(db(), { email: "ana@mail.com", password: PASSWORD }, "1.1.1.1")
    const linked = await customerFromGoogle(db(), claims)
    expect(linked.id).toBe(c.id)
    expect(linked.googleSub).toBe("g-123")
    const again = await customerFromGoogle(db(), { ...claims, email: "cambiado@mail.com" })
    expect(again.id).toBe(c.id)
  })

  it("crea la cuenta si no existe", async () => {
    const created = await customerFromGoogle(db(), claims)
    const [row] = await db().select().from(customer).where(eq(customer.id, created.id))
    expect(row.email).toBe("ana@mail.com")
    expect(row.passwordHash).toBeNull()
  })
})
