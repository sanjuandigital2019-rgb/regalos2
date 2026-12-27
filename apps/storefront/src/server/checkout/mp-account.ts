import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from "crypto"
import { eq } from "drizzle-orm"

import type { DbOrTx } from "../db"
import * as s from "../db/schema"
import { AppError } from "../errors"

/**
 * Cuenta de Mercado Pago vinculada desde el panel (OAuth, flujo de codigo con
 * PKCE). La aplicacion pone MERCADOPAGO_CLIENT_ID y MERCADOPAGO_CLIENT_SECRET;
 * el duenio autoriza con su cuenta y las ventas se cobran ahi. Los tokens se
 * guardan cifrados (AES-256-GCM) con una clave derivada de SESSION_SECRET:
 * una copia de la base no alcanza para usarlos.
 */

type Env = Record<string, string | undefined>
type Tokens = { access: string; refresh: string | null }

/** Lo que se guarda en la tabla setting. Solo "sealed" es secreto. */
type StoredAccount = {
  user_id: string
  nickname: string | null
  expires_at: string
  linked_at: string
  sealed: string
}

export type LinkedAccount = { userId: string; nickname: string | null; expiresAt: Date; linkedAt: Date }

const SETTING_KEY = "mercadopago_account"
const TOKEN_URL = "https://api.mercadopago.com/oauth/token"
const DAY_MS = 86_400_000
/** El token dura 180 dias: la tarea diaria lo renueva cuando le queda menos de esto */
const RENEW_BEFORE_MS = 30 * DAY_MS

export const mpLinkEnabled = (env: Env = process.env) =>
  Boolean(env.MERCADOPAGO_CLIENT_ID?.trim() && env.MERCADOPAGO_CLIENT_SECRET?.trim())

/** Tiene que ser igual, letra por letra, a la "URL de redireccionamiento" de la aplicacion. */
export const mpCallbackUrl = (base: string) => `${base.replace(/\/$/, "")}/api/admin/mercadopago/callback`

// ---------------------------------------------------------------- cifrado

function key(env: Env = process.env): Buffer {
  if (!env.SESSION_SECRET) {
    throw new AppError(AppError.Types.UNEXPECTED_STATE, "Falta SESSION_SECRET para guardar la cuenta de Mercado Pago.")
  }
  return createHmac("sha256", env.SESSION_SECRET).update("mercadopago-account").digest()
}

export function seal(tokens: Tokens, env?: Env): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", key(env), iv)
  const data = Buffer.concat([cipher.update(JSON.stringify(tokens), "utf8"), cipher.final()])
  return [iv, cipher.getAuthTag(), data].map((b) => b.toString("base64url")).join(".")
}

/** null si se altero o si cambio SESSION_SECRET (hay que volver a vincular). */
export function unseal(sealed: string, env?: Env): Tokens | null {
  try {
    const [iv, tag, data] = sealed.split(".").map((p) => Buffer.from(p, "base64url"))
    const decipher = createDecipheriv("aes-256-gcm", key(env), iv, { authTagLength: 16 })
    decipher.setAuthTag(tag)
    return JSON.parse(Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8")) as Tokens
  } catch {
    return null
  }
}

// ---------------------------------------------------------------- vincular

export type MpFlow = { state: string; verifier: string }

export function startMpFlow(redirectUri: string, env: Env = process.env) {
  const flow: MpFlow = {
    state: randomBytes(24).toString("base64url"),
    verifier: randomBytes(48).toString("base64url"),
  }
  const url = new URL("https://auth.mercadopago.com/authorization")
  url.search = new URLSearchParams({
    client_id: env.MERCADOPAGO_CLIENT_ID?.trim() ?? "",
    response_type: "code",
    platform_id: "mp",
    state: flow.state,
    redirect_uri: redirectUri,
    code_challenge: createHash("sha256").update(flow.verifier).digest("base64url"),
    code_challenge_method: "S256",
  }).toString()
  return { url: url.toString(), flow }
}

type TokenResponse = {
  access_token?: string
  refresh_token?: string
  expires_in?: number
  user_id?: number | string
  live_mode?: boolean
  message?: string
  error?: string
}

async function requestToken(
  body: Record<string, string>
): Promise<Required<Pick<TokenResponse, "access_token">> & TokenResponse> {
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    signal: AbortSignal.timeout(15_000),
    body: JSON.stringify({
      client_id: process.env.MERCADOPAGO_CLIENT_ID?.trim(),
      client_secret: process.env.MERCADOPAGO_CLIENT_SECRET?.trim(),
      ...body,
    }),
  })
  const json = (await response.json().catch(() => ({}))) as TokenResponse
  if (!response.ok || !json.access_token) {
    // Nunca se registra la respuesta entera: puede traer tokens
    throw new Error(`Mercado Pago respondió ${response.status}: ${json.error ?? json.message ?? "sin token"}`)
  }
  return { ...json, access_token: json.access_token }
}

const stored = (t: TokenResponse & { access_token: string }, previousRefresh: string | null, now: number) => ({
  expires_at: new Date(now + (t.expires_in ?? 15_552_000) * 1000).toISOString(),
  sealed: seal({ access: t.access_token, refresh: t.refresh_token ?? previousRefresh }),
})

/** Canjea el codigo, comprueba que la cuenta sea argentina y real, y la guarda. */
export async function linkAccount(db: DbOrTx, code: string, verifier: string, redirectUri: string, now = Date.now()) {
  let token: Awaited<ReturnType<typeof requestToken>>
  let me: { id?: number | string; nickname?: string; site_id?: string }
  try {
    token = await requestToken({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      code_verifier: verifier,
    })
    const response = await fetch("https://api.mercadopago.com/users/me", {
      headers: { Authorization: `Bearer ${token.access_token}` },
      signal: AbortSignal.timeout(15_000),
    })
    if (!response.ok) throw new Error(`No se pudo leer la cuenta (${response.status})`)
    me = await response.json()
  } catch (error) {
    console.error("No se pudo vincular Mercado Pago:", (error as Error).message)
    throw new AppError(
      AppError.Types.CONFLICT,
      "Mercado Pago no confirmó la vinculación. Probá de nuevo; si sigue fallando, revisá la aplicación."
    )
  }
  if (token.live_mode === false) {
    throw new AppError(AppError.Types.INVALID_DATA, "Esa es una cuenta de prueba: con ella no se cobra de verdad.")
  }
  if (me.site_id !== "MLA") {
    throw new AppError(AppError.Types.INVALID_DATA, "La cuenta de Mercado Pago tiene que ser de Argentina.")
  }
  const value: StoredAccount = {
    user_id: String(token.user_id ?? me.id ?? ""),
    nickname: me.nickname?.slice(0, 100) ?? null,
    linked_at: new Date(now).toISOString(),
    ...stored(token, null, now),
  }
  await db
    .insert(s.setting)
    .values({ key: SETTING_KEY, value })
    .onConflictDoUpdate({ target: s.setting.key, set: { value, updatedAt: new Date(now) } })
  return { nickname: value.nickname }
}

export async function unlinkAccount(db: DbOrTx) {
  await db.delete(s.setting).where(eq(s.setting.key, SETTING_KEY))
}

// ---------------------------------------------------------------- usar

async function readAccount(db: DbOrTx) {
  const [row] = await db.select().from(s.setting).where(eq(s.setting.key, SETTING_KEY))
  return (row?.value as StoredAccount | undefined) ?? null
}

export async function linkedAccount(db: DbOrTx): Promise<(LinkedAccount & { usable: boolean }) | null> {
  const account = await readAccount(db)
  if (!account) return null
  const expiresAt = new Date(account.expires_at)
  return {
    userId: account.user_id,
    nickname: account.nickname,
    expiresAt,
    linkedAt: new Date(account.linked_at),
    usable: expiresAt.getTime() > Date.now() && unseal(account.sealed) !== null,
  }
}

/** Token de la cuenta vinculada, o null si no hay, vencio o no se puede leer. */
export async function linkedAccessToken(db: DbOrTx, now = Date.now()): Promise<string | null> {
  const account = await readAccount(db)
  if (!account || new Date(account.expires_at).getTime() <= now) return null
  return unseal(account.sealed)?.access ?? null
}

/**
 * Renueva el token si le queda poco. El refresh_token sirve una sola vez: la
 * fila queda tomada mientras se canjea para que dos pasadas no lo gasten.
 */
export async function renewLinkedAccount(db: DbOrTx, now = Date.now()): Promise<"none" | "fresh" | "renewed"> {
  if (!mpLinkEnabled()) return "none"
  return db.transaction(async (tx) => {
    const [row] = await tx.select().from(s.setting).where(eq(s.setting.key, SETTING_KEY)).for("update")
    const account = row?.value as StoredAccount | undefined
    if (!account) return "none"
    if (new Date(account.expires_at).getTime() - now > RENEW_BEFORE_MS) return "fresh"
    const refresh = unseal(account.sealed)?.refresh
    if (!refresh) throw new Error("La cuenta vinculada no se puede renovar: hay que vincularla de nuevo.")
    const token = await requestToken({ grant_type: "refresh_token", refresh_token: refresh })
    await tx
      .update(s.setting)
      .set({ value: { ...account, ...stored(token, refresh, now) } })
      .where(eq(s.setting.key, SETTING_KEY))
    return "renewed"
  })
}
