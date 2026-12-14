import { createHash, randomBytes, timingSafeEqual } from "crypto"
import { eq } from "drizzle-orm"

import type { DbOrTx } from "../db"
import { customer } from "../db/schema"
import { AppError } from "../errors"
import { newId } from "../ids"

/**
 * Ingreso con Google (OpenID Connect, flujo de codigo con PKCE). Sin
 * GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET la tienda no muestra el boton.
 * El id_token se obtiene del endpoint de Google por TLS con el secreto, asi
 * que alcanza con validar sus datos (audiencia, emisor, vencimiento, nonce).
 */
export const googleEnabled = (env: Record<string, string | undefined> = process.env) =>
  Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET)

export const googleCallbackUrl = (baseUrl: string, countryCode = "ar") =>
  `${baseUrl.replace(/\/$/, "")}/${countryCode}/auth/google/callback`

export type GoogleFlow = { state: string; verifier: string; nonce: string }

export function startGoogleFlow(redirectUri: string, clientId = process.env.GOOGLE_CLIENT_ID ?? "") {
  const flow: GoogleFlow = {
    state: randomBytes(16).toString("base64url"),
    verifier: randomBytes(32).toString("base64url"),
    nonce: randomBytes(16).toString("base64url"),
  }
  const challenge = createHash("sha256").update(flow.verifier).digest("base64url")
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth")
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state: flow.state,
    nonce: flow.nonce,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString()
  return { url: url.toString(), flow }
}

export type GoogleClaims = {
  iss: string
  aud: string
  exp: number
  sub: string
  email?: string
  email_verified?: boolean
  given_name?: string
  family_name?: string
  nonce?: string
}

const same = (a: string, b: string) => {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

/** Valida los datos del id_token de Google. Devuelve un mensaje de error o null. */
export function claimsProblem(claims: GoogleClaims, clientId: string, nonce: string, now = Date.now()): string | null {
  if (!["https://accounts.google.com", "accounts.google.com"].includes(claims.iss)) return "emisor"
  if (claims.aud !== clientId) return "audiencia"
  if (!claims.exp || claims.exp * 1000 < now) return "vencido"
  if (!claims.nonce || !same(claims.nonce, nonce)) return "nonce"
  if (!claims.sub) return "sub"
  if (!claims.email || claims.email_verified !== true) return "email"
  return null
}

export async function exchangeGoogleCode(code: string, flow: GoogleFlow, redirectUri: string): Promise<GoogleClaims> {
  const clientId = process.env.GOOGLE_CLIENT_ID ?? ""
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    signal: AbortSignal.timeout(10_000),
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
      code_verifier: flow.verifier,
    }),
  }).catch(() => null)
  const body = (await response?.json().catch(() => null)) as { id_token?: string } | null
  if (!response?.ok || !body?.id_token) {
    throw new AppError(AppError.Types.UNAUTHORIZED, "Google no confirmó el ingreso.")
  }
  let claims: GoogleClaims
  try {
    claims = JSON.parse(Buffer.from(body.id_token.split(".")[1], "base64url").toString("utf8"))
  } catch {
    throw new AppError(AppError.Types.UNAUTHORIZED, "Google no confirmó el ingreso.")
  }
  if (claimsProblem(claims, clientId, flow.nonce)) {
    throw new AppError(AppError.Types.UNAUTHORIZED, "Google no confirmó el ingreso.")
  }
  return claims
}

/**
 * Busca o crea el cliente de Google: primero por la cuenta de Google; si no,
 * por el email (Google lo verifico) y lo vincula; si no existe, lo crea.
 */
export async function customerFromGoogle(db: DbOrTx, claims: GoogleClaims) {
  const [bySub] = await db.select().from(customer).where(eq(customer.googleSub, claims.sub))
  if (bySub) {
    return bySub
  }
  const email = claims.email!.trim().toLowerCase()
  const [byEmail] = await db.select().from(customer).where(eq(customer.email, email))
  if (byEmail) {
    const [linked] = await db
      .update(customer)
      .set({ googleSub: claims.sub, emailVerifiedAt: byEmail.emailVerifiedAt ?? new Date() })
      .where(eq(customer.id, byEmail.id))
      .returning()
    return linked
  }
  const [created] = await db
    .insert(customer)
    .values({
      id: newId("cus"),
      email,
      firstName: (claims.given_name ?? "").slice(0, 100),
      lastName: (claims.family_name ?? "").slice(0, 100),
      googleSub: claims.sub,
      emailVerifiedAt: new Date(),
    })
    .returning()
  return created
}
