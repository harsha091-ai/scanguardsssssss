"use client"

import { useEffect, useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Loader2,
  Mail,
  Phone,
  MapPin,
  Wallet,
  Clock,
  CheckCircle2,
  ExternalLink,
  CalendarDays,
} from "lucide-react"
import { getGuardDetail, type GuardDetail } from "@/app/admin/guard-detail-actions"
import { formatINR } from "@/lib/salary"

export function GuardDetailDialog({
  open,
  onOpenChange,
  guardId,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  guardId: string
}) {
  const [data, setData] = useState<GuardDetail | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setLoading(true)
    setError(null)
    setData(null)
    getGuardDetail(guardId)
      .then((res) => {
        if (cancelled) return
        if (!res) setError("Could not load guard details.")
        else setData(res)
      })
      .catch(() => {
        if (!cancelled) setError("Could not load guard details.")
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [open, guardId])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        {loading && (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        )}
        {error && (
          <p className="py-10 text-center text-sm text-destructive">{error}</p>
        )}
        {data && (
          <>
            <DialogHeader>
              <DialogTitle className="text-balance">{data.full_name}</DialogTitle>
              <DialogDescription>Guard profile, attendance, and salary for this month.</DialogDescription>
            </DialogHeader>

            <div className="mt-4 grid gap-4">
              <section className="grid gap-3 rounded-lg border border-border p-4 sm:grid-cols-2">
                <DetailRow icon={<Mail className="h-4 w-4" />} label="Email" value={data.email ?? "—"} />
                <DetailRow icon={<Phone className="h-4 w-4" />} label="Phone" value={data.phone ?? "—"} />
                <DetailRow
                  icon={<MapPin className="h-4 w-4" />}
                  label="Assigned site"
                  value={
                    data.site_name
                      ? data.site_address
                        ? `${data.site_name} — ${data.site_address}`
                        : data.site_name
                      : "Not assigned"
                  }
                />
                <DetailRow
                  icon={<Wallet className="h-4 w-4" />}
                  label="Base salary"
                  value={formatINR(data.base_salary)}
                />
                <DetailRow
                  icon={<Clock className="h-4 w-4" />}
                  label="Shift"
                  value={
                    data.shift_start && data.shift_end
                      ? `${formatHM(data.shift_start)} – ${formatHM(data.shift_end)}`
                      : "Not set"
                  }
                />
              </section>

              <section className="rounded-lg border border-border p-4">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CalendarDays className="h-4 w-4 text-muted-foreground" />
                    <h3 className="text-sm font-semibold">This month&apos;s attendance</h3>
                  </div>
                  <Badge variant="secondary" className="gap-1">
                    <CheckCircle2 className="h-3 w-3" />
                    {data.presentDaysThisMonth} present
                  </Badge>
                </div>
                {data.monthAttendance.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    No scans recorded this month.
                  </p>
                ) : (
                  <ul className="divide-y divide-border">
                    {data.monthAttendance.map((row) => {
                      const date = new Date(row.date).toLocaleDateString("en-IN", {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                      })
                      const time = row.marked_at
                        ? new Date(row.marked_at).toLocaleTimeString("en-IN", {
                            hour: "numeric",
                            minute: "2-digit",
                          })
                        : null
                      const mapsHref =
                        row.latitude != null && row.longitude != null
                          ? `https://www.google.com/maps?q=${row.latitude},${row.longitude}`
                          : null
                      return (
                        <li key={row.id} className="flex flex-wrap items-start justify-between gap-2 py-3">
                          <div className="min-w-0">
                            <p className="text-sm font-medium">{date}</p>
                            <p className="text-xs text-muted-foreground">
                              {row.site_name ?? "—"}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            {time && (
                              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                                <Clock className="h-3 w-3" />
                                {time}
                              </span>
                            )}
                            {mapsHref ? (
                              <a
                                href={mapsHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                              >
                                <MapPin className="h-3 w-3" />
                                View location
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            ) : (
                              <span className="text-xs text-muted-foreground">No location</span>
                            )}
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </section>

              <section className="rounded-lg border border-border p-4">
                <div className="mb-3 flex items-center gap-2">
                  <Wallet className="h-4 w-4 text-muted-foreground" />
                  <h3 className="text-sm font-semibold">Salary breakdown</h3>
                </div>
                <dl className="grid gap-2 text-sm sm:grid-cols-2">
                  <SalaryLine label="Per day" value={formatINR(data.salary.perDaySalary)} />
                  <SalaryLine label="Present days" value={`${data.salary.presentDays} / 26`} />
                  <SalaryLine
                    label="Absent deduction"
                    value={`- ${formatINR(data.salary.absentDeduction)}`}
                  />
                  <SalaryLine
                    label="Earned (after absent)"
                    value={formatINR(data.salary.earnedAfterAbsence)}
                  />
                  <SalaryLine
                    label={`EPF (${data.salary.epfPercent}%)${data.salary.epfEnabled ? "" : " — off"}`}
                    value={`- ${formatINR(data.salary.epf)}`}
                  />
                  <SalaryLine
                    label={`ESI (${data.salary.esiPercent}%)${data.salary.esiEnabled ? "" : " — off"}`}
                    value={`- ${formatINR(data.salary.esi)}`}
                  />
                  <SalaryLine
                    label="Final salary"
                    value={formatINR(data.salary.finalSalary)}
                    emphasize
                  />
                </dl>
              </section>
            </div>

            <div className="mt-4 flex justify-end">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Close
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

function DetailRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode
  label: string
  value: string
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 text-muted-foreground">{icon}</div>
      <div className="min-w-0 flex-1">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="truncate text-sm font-medium text-foreground">{value}</p>
      </div>
    </div>
  )
}

function formatHM(t: string) {
  const [hh, mm] = t.split(":")
  const d = new Date()
  d.setHours(Number(hh) || 0, Number(mm) || 0, 0, 0)
  return d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })
}

function SalaryLine({
  label,
  value,
  emphasize,
}: {
  label: string
  value: string
  emphasize?: boolean
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-dashed border-border/60 py-1.5 last:border-b-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={`font-medium ${emphasize ? "text-base text-primary" : "text-foreground"}`}>{value}</dd>
    </div>
  )
}
