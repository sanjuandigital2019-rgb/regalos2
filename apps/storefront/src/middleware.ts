import { NextRequest, NextResponse } from "next/server"

const COUNTRY = "ar"

/** La tienda vende solo en Argentina: toda ruta va con /ar adelante. */
export function middleware(request: NextRequest) {
  const { pathname, search, origin } = request.nextUrl
  if (pathname.includes(".")) {
    return NextResponse.next()
  }
  const first = pathname.split("/")[1]?.toLowerCase()
  if (first === COUNTRY) {
    return NextResponse.next()
  }
  // Otro pais de dos letras: se cambia por el nuestro; si no, se agrega adelante
  const rest = /^[a-z]{2}$/.test(first ?? "") ? pathname.slice(3) : pathname === "/" ? "" : pathname
  return NextResponse.redirect(`${origin}/${COUNTRY}${rest}${search}`, 307)
}

export const config = {
  matcher: [
    // La API, el panel y los archivos estaticos se sirven sin el pais en la ruta
    "/((?!api|admin|_next/static|_next/image|favicon.ico|opengraph-image|twitter-image|icon.svg|apple-icon.png|brand/|productos/|images|assets|png|svg|jpg|jpeg|gif|webp).*)",
  ],
}
