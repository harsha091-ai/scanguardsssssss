import { NextResponse } from "next/server"
import { runLateScanCheck } from "@/lib/late-alert"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function GET(request: Request) {
  // Vercel Cron sends `Authorization: Bearer <CRON_SECRET>` automatically when the
  // env var is set. Allow either that header or a `?secret=` query for manual testing.
  const auth = request.headers.get("authorization") || ""
  const url = new URL(request.url)
  const querySecret = url.searchParams.get("secret") || ""
  const secret = process.env.CRON_SECRET

  if (secret) {
    const headerOk = auth === `Bearer ${secret}`
    const queryOk = querySecret === secret
    if (!headerOk && !queryOk) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 })
    }
  }

  const result = await runLateScanCheck()
  return NextResponse.json(result)
}
