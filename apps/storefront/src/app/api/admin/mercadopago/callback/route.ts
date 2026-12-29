import { NextRequest, NextResponse } from "next/server"

import { currentStaff } from "@server/auth/current"
import { takeMpFlow } from "@server/auth/mp-flow"
import { baseUrl } from "@server/checkout/mercadopago"
import { linkAccount, mpCallbackUrl, mpLinkEnabled } from "@server/checkout/mp-account"
import { db } from "@server/db"
import { isAppError } from "@server/errors"
import { openAppPage } from "@server/http/open-app"

export const dynamic = "force-dynamic"

/** Mercado Pago vuelve aca despues de que el administrador autoriza su cuenta. */
export async function GET(req: NextRequest) {
  const back = (estado: string) => NextResponse.redirect(`${baseUrl()}/admin/mercadopago?estado=${estado}`)
  const staff = await currentStaff()
  if (!staff) return openAppPage(req, "/admin/ingresar") ?? NextResponse.redirect(`${baseUrl()}/admin/ingresar`)
  if (staff.role !== "admin" || !mpLinkEnabled()) return NextResponse.redirect(`${baseUrl()}/admin`)

  const flow = await takeMpFlow(staff.id)
  const params = req.nextUrl.searchParams
  if (params.get("error")) return back("cancelada")
  const code = params.get("code")
  if (!flow || !code || params.get("state") !== flow.state) return back("vencida")
  try {
    await linkAccount(db(), code, flow.verifier, mpCallbackUrl(baseUrl()))
    return back("vinculada")
  } catch (error) {
    if (isAppError(error) && error.type === "invalid_data") return back("cuenta")
    console.error("Vinculacion de Mercado Pago fallida:", (error as Error).message)
    return back("error")
  }
}
