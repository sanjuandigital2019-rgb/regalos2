import { NextRequest, NextResponse } from "next/server"

import { finishGoogleLogin, googleLoginStarted, takeGoogleReturnPath } from "@lib/data/google-auth"
import { openAppPage } from "@server/http/open-app"

/** Google vuelve acá después de que el cliente elige su cuenta. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ countryCode: string }> }) {
  const { countryCode } = await params
  const query = Object.fromEntries(request.nextUrl.searchParams)

  if (!(await googleLoginStarted())) {
    const page = openAppPage(request, `/${countryCode}/account?google=error`)
    if (page) return page
  }

  const result = await finishGoogleLogin(query)
  const back = await takeGoogleReturnPath()
  const target =
    "error" in result
      ? `${back ?? `/${countryCode}/account`}?google=error`
      : back ?? `/${countryCode}/account`
  return NextResponse.redirect(new URL(target, request.url))
}
