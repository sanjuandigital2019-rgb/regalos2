import { sql } from "drizzle-orm"
import { NextResponse } from "next/server"

import { db } from "@server/db"

export const dynamic = "force-dynamic"

/** Para monitoreo: responde 200 si la app llega a la base. No muestra detalles. */
export async function GET() {
  try {
    await db().execute(sql`select 1`)
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return NextResponse.json({ ok: false }, { status: 503, headers: { "Cache-Control": "no-store" } })
  }
}
