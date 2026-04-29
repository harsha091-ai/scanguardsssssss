import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { createClient } from "@/lib/supabase/server"
import { requireRole } from "@/lib/auth"
import { calculateSalary, formatINR, WORKING_DAYS } from "@/lib/salary"

export default async function SalaryPage() {
  const { user } = await requireRole("guard")
  const supabase = await createClient()

  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth()
  const start = new Date(year, month, 1).toISOString().slice(0, 10)
  const end = new Date(year, month + 1, 0).toISOString().slice(0, 10)

  const [{ data: guard }, { count }] = await Promise.all([
    supabase
      .from("guards")
      .select("base_salary, full_name, epf_percent, esi_percent, epf_enabled, esi_enabled")
      .eq("id", user.id)
      .single(),
    supabase
      .from("attendance")
      .select("id", { count: "exact", head: true })
      .eq("guard_id", user.id)
      .eq("status", "present")
      .gte("date", start)
      .lte("date", end),
  ])

  const baseSalary = Number(guard?.base_salary ?? 0)
  const presentDays = count ?? 0
  const s = calculateSalary(baseSalary, presentDays, {
    epfPercent: Number(guard?.epf_percent ?? 4),
    esiPercent: Number(guard?.esi_percent ?? 25),
    epfEnabled: guard?.epf_enabled ?? true,
    esiEnabled: guard?.esi_enabled ?? true,
  })

  const monthLabel = now.toLocaleDateString("en-IN", { month: "long", year: "numeric" })

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Salary breakdown</h1>
        <p className="text-sm text-muted-foreground">{monthLabel}</p>
      </div>

      {baseSalary === 0 && (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="p-4 text-sm">
            Your base salary has not been set yet. Please contact your admin.
          </CardContent>
        </Card>
      )}

      <Card className="bg-gradient-to-br from-primary to-primary/85 text-primary-foreground">
        <CardContent className="flex flex-col gap-2 p-6">
          <p className="text-xs uppercase tracking-wider opacity-80">Take-home this month</p>
          <p className="text-4xl font-semibold tracking-tight">{formatINR(s.finalSalary)}</p>
          <p className="text-sm opacity-90">
            Based on {s.presentDays} present / {WORKING_DAYS} working days
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">How this is calculated</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Row label="Base salary" value={formatINR(s.baseSalary)} />
            <Row label="Per day salary" value={formatINR(s.perDaySalary)} hint={`Base ÷ ${WORKING_DAYS}`} />
            <Row label="Present days" value={String(s.presentDays)} />
            <Row label="Absent days" value={String(s.absentDays)} />
            <Row
              label="Absent deduction"
              value={`- ${formatINR(s.absentDeduction)}`}
              negative
              hint={`${s.absentDays} × per-day`}
            />
            <Row
              label="Earned (after absent)"
              value={formatINR(s.earnedAfterAbsence)}
              hint="Base − absent deduction"
            />
            <Row
              label={`EPF (${s.epfPercent}%)${s.epfEnabled ? "" : " — off"}`}
              value={`- ${formatINR(s.epf)}`}
              negative={s.epfEnabled}
              hint={s.epfEnabled ? "of earned amount" : "disabled by admin"}
            />
            <Row
              label={`ESI (${s.esiPercent}%)${s.esiEnabled ? "" : " — off"}`}
              value={`- ${formatINR(s.esi)}`}
              negative={s.esiEnabled}
              hint={s.esiEnabled ? "of earned amount" : "disabled by admin"}
            />
            <Row
              label="Total deductions"
              value={`- ${formatINR(s.totalDeductions)}`}
              negative
              hint="absent + EPF + ESI"
            />
          </dl>
          <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
            <span className="text-sm font-medium">Final salary</span>
            <span className="text-xl font-semibold text-primary">{formatINR(s.finalSalary)}</span>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function Row({ label, value, hint, negative }: { label: string; value: string; hint?: string; negative?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 rounded-md bg-muted/50 px-3 py-2.5">
      <div className="flex flex-col">
        <dt className="text-sm">{label}</dt>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </div>
      <dd className={`text-sm font-medium ${negative ? "text-destructive" : ""}`}>{value}</dd>
    </div>
  )
}
