import { NextRequest, NextResponse } from "next/server"

import { finishGoogleLogin, takeGoogleReturnPath } from "@lib/data/google-auth"

/** Google vuelve acá después de que el cliente elige su cuenta. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ countryCode: string }> }) {
  const { countryCode } = await params
  const query = Object.fromEntries(request.nextUrl.searchParams)

  const result = await finishGoogleLogin(query)
  const back = await takeGoogleReturnPath()
  const target =
    "error" in result
      ? `${back ?? `/${countryCode}/account`}?google=error`
      : back ?? `/${countryCode}/account`
  return NextResponse.redirect(new URL(target, request.url))
}
