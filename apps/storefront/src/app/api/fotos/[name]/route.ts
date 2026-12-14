import { readFile } from "fs/promises"
import path from "path"
import { NextResponse } from "next/server"

import { LOCAL_UPLOADS } from "@server/storage"

const TYPES: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", avif: "image/avif" }

/** Solo en desarrollo: sirve las fotos guardadas en .uploads cuando no hay Supabase. */
export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params
  if (process.env.NODE_ENV === "production" || !/^[a-z0-9_]+\.(jpg|png|webp|avif)$/.test(name)) {
    return new NextResponse(null, { status: 404 })
  }
  try {
    const file = await readFile(path.join(LOCAL_UPLOADS, name))
    return new NextResponse(new Uint8Array(file), {
      headers: { "Content-Type": TYPES[name.split(".").pop()!], "X-Content-Type-Options": "nosniff" },
    })
  } catch {
    return new NextResponse(null, { status: 404 })
  }
}
