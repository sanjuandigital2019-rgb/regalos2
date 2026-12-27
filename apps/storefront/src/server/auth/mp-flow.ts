import "server-only"

import { cookies } from "next/headers"

import type { MpFlow } from "../checkout/mp-account"

const secure = process.env.NODE_ENV === "production"
const COOKIE = `${secure ? "__Host-" : ""}rg_mp`
const options = { httpOnly: true, sameSite: "lax" as const, secure, path: "/" }

/** Guarda state y verifier del intento, atados a quien lo empezo. Dura lo que tarda en autorizar. */
export async function saveMpFlow(flow: MpFlow, staffId: string) {
  ;(await cookies()).set(COOKIE, JSON.stringify({ ...flow, staffId }), { ...options, maxAge: 60 * 15 })
}

/** Lee el intento y lo borra: sirve una sola vez. */
export async function takeMpFlow(staffId: string): Promise<MpFlow | null> {
  const jar = await cookies()
  const raw = jar.get(COOKIE)?.value
  jar.set(COOKIE, "", { ...options, maxAge: 0 })
  try {
    const flow = raw ? (JSON.parse(raw) as MpFlow & { staffId: string }) : null
    return flow?.state && flow.verifier && flow.staffId === staffId ? flow : null
  } catch {
    return null
  }
}
