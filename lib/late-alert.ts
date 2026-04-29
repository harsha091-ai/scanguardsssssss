import { createAdminClient } from "@/lib/supabase/admin"

const FROM = process.env.NOTIFY_FROM_EMAIL || "Chowkidar Security <onboarding@resend.dev>"
const TO = process.env.LATE_ALERT_TO_EMAIL || ""

type GuardInfo = {
  id: string
  full_name: string
  email: string | null
  phone: string | null
  shift_start: string
  site_name: string | null
}

function emailHtml(guard: GuardInfo, hoursLate: number, dateLabel: string) {
  const start = guard.shift_start.slice(0, 5)
  return `
  <div style="font-family:ui-sans-serif,system-ui,Helvetica,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#f8fafc;color:#0f172a">
    <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:24px">
      <div style="font-size:11px;letter-spacing:2px;color:#b91c1c;text-transform:uppercase;font-weight:700">Late scan alert</div>
      <h1 style="margin:8px 0 0;font-size:20px">${guard.full_name} has not scanned</h1>
      <p style="font-size:14px;line-height:1.6;color:#334155;margin-top:12px">
        ${guard.full_name}'s shift started at <b>${start}</b> on ${dateLabel}, but they have not marked attendance yet
        (${hoursLate.toFixed(1)} hours late).
      </p>
      <table style="margin-top:16px;font-size:14px;border-collapse:collapse;width:100%">
        <tr><td style="padding:6px 0;color:#64748b;width:120px">Site</td><td>${guard.site_name ?? "—"}</td></tr>
        <tr><td style="padding:6px 0;color:#64748b">Email</td><td>${guard.email ?? "—"}</td></tr>
        <tr><td style="padding:6px 0;color:#64748b">Phone</td><td>${guard.phone ?? "—"}</td></tr>
        <tr><td style="padding:6px 0;color:#64748b">Shift start</td><td>${start} IST</td></tr>
      </table>
      <p style="margin-top:24px;font-size:12px;color:#64748b">
        You will receive at most one alert per guard per day. If they scan later, no further alert is sent.
      </p>
    </div>
  </div>`
}

async function sendEmail(subject: string, html: string) {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey || !TO) {
    console.log("[v0] late-alert: missing RESEND_API_KEY or LATE_ALERT_TO_EMAIL, skipping")
    return { ok: false, reason: "missing-env" as const }
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM, to: [TO], subject, html }),
  })
  if (!res.ok) {
    const body = await res.text().catch(() => "")
    console.log("[v0] late-alert: resend error", res.status, body)
    return { ok: false, reason: "resend-error" as const, status: res.status }
  }
  return { ok: true as const }
}

/**
 * Check every guard whose shift started >= 2 hours ago in IST and who has not
 * scanned today. Send one email per guard per day (deduped via `late_alerts`).
 */
export async function runLateScanCheck() {
  let admin
  try {
    admin = createAdminClient()
  } catch (e) {
    return { ok: false, error: "Missing Supabase service role." } as const
  }

  // Current time in IST.
  const nowUtc = new Date()
  const istNow = new Date(nowUtc.getTime() + 5.5 * 60 * 60 * 1000)
  const istHours = istNow.getUTCHours() + istNow.getUTCMinutes() / 60
  // YYYY-MM-DD in IST.
  const istDate = istNow.toISOString().slice(0, 10)
  const dateLabel = istNow.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC", // istNow is already shifted; treat as UTC clock
  })

  // Pull all guards with a shift_start configured.
  const { data: guards, error: gErr } = await admin
    .from("guards")
    .select("id, full_name, email, phone, shift_start, sites(site_name)")
    .not("shift_start", "is", null)

  if (gErr) return { ok: false, error: gErr.message } as const
  if (!guards || guards.length === 0) return { ok: true, checked: 0, sent: 0 } as const

  // Today's attendance and today's already-sent alerts.
  const [{ data: marked }, { data: alerted }] = await Promise.all([
    admin.from("attendance").select("guard_id").eq("date", istDate),
    admin.from("late_alerts").select("guard_id").eq("date", istDate),
  ])
  const markedSet = new Set((marked ?? []).map((r) => r.guard_id))
  const alertedSet = new Set((alerted ?? []).map((r) => r.guard_id))

  let sent = 0
  let skipped = 0

  for (const g of guards as unknown as Array<{
    id: string
    full_name: string
    email: string | null
    phone: string | null
    shift_start: string
    sites: { site_name: string } | { site_name: string }[] | null
  }>) {
    if (markedSet.has(g.id) || alertedSet.has(g.id)) {
      skipped++
      continue
    }
    const [hh, mm] = g.shift_start.split(":")
    const shiftHours = (Number(hh) || 0) + (Number(mm) || 0) / 60
    const hoursLate = istHours - shiftHours
    if (hoursLate < 2) {
      skipped++
      continue
    }

    const siteRel = g.sites
    const site_name = Array.isArray(siteRel) ? siteRel[0]?.site_name ?? null : siteRel?.site_name ?? null

    const subject = `Late scan: ${g.full_name} has not marked attendance`
    const html = emailHtml(
      { id: g.id, full_name: g.full_name, email: g.email, phone: g.phone, shift_start: g.shift_start, site_name },
      hoursLate,
      dateLabel,
    )

    const r = await sendEmail(subject, html)
    if (r.ok) {
      // Record the alert so we don't email again today.
      const { error: insErr } = await admin
        .from("late_alerts")
        .insert({ guard_id: g.id, date: istDate })
        .select()
        .single()
      if (insErr) {
        console.log("[v0] late-alert insert error:", insErr.message)
      }
      sent++
    }
  }

  return { ok: true, checked: guards.length, sent, skipped } as const
}
