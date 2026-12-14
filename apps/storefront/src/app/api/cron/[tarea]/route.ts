import { timingSafeEqual } from "crypto"
import { NextResponse } from "next/server"

import { db } from "@server/db"
import { dailyJobs, JOBS, type JobName } from "@server/jobs"

export const dynamic = "force-dynamic"
export const maxDuration = 60

/** Vercel Cron manda "Authorization: Bearer CRON_SECRET". Sin el secreto configurado no corre nada. */
function authorized(req: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || secret.length < 32) return false
  const got = Buffer.from(req.headers.get("authorization") ?? "")
  const want = Buffer.from(`Bearer ${secret}`)
  return got.length === want.length && timingSafeEqual(got, want)
}

/** GET /api/cron/diario corre todas las tareas; /api/cron/pagos, /entregas, etc. corren una sola. */
export async function GET(req: Request, { params }: { params: Promise<{ tarea: string }> }) {
  if (!authorized(req)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 })
  }
  const { tarea } = await params
  if (tarea === "diario") {
    return NextResponse.json(await dailyJobs(db()))
  }
  const job = JOBS[tarea as JobName]
  if (!job) {
    return NextResponse.json({ error: "Tarea desconocida" }, { status: 404 })
  }
  return NextResponse.json(await (job as (d: ReturnType<typeof db>) => Promise<unknown>)(db()))
}
