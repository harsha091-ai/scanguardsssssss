"use server"

import { createClient } from "@/lib/supabase/server"
import { requireRole } from "@/lib/auth"
import { calculateSalary, type SalaryBreakdown } from "@/lib/salary"

export type AttendanceRow = {
  id: string
  date: string
  marked_at: string | null
  status: string
  latitude: number | null
  longitude: number | null
  accuracy_m: number | null
  site_name: string | null
}

export type GuardDetail = {
  id: string
  full_name: string
  email: string | null
  phone: string | null
  base_salary: number
  site_name: string | null
  site_address: string | null
  shift_start: string | null
  shift_end: string | null
  epf_percent: number
  esi_percent: number
  epf_enabled: boolean
  esi_enabled: boolean
  monthAttendance: AttendanceRow[]
  presentDaysThisMonth: number
  salary: SalaryBreakdown
}

export async function getGuardDetail(guardId: string): Promise<GuardDetail | null> {
  await requireRole("admin")
  const supabase = await createClient()

  const { data: guard } = await supabase
    .from("guards")
    .select(
      "id, full_name, email, phone, base_salary, epf_percent, esi_percent, epf_enabled, esi_enabled, shift_start, shift_end, sites:site_id ( site_name, address )",
    )
    .eq("id", guardId)
    .single()

  if (!guard) return null

  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10)
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10)

  const { data: rows } = await supabase
    .from("attendance")
    .select("id, date, marked_at, status, latitude, longitude, accuracy_m, sites:site_id ( site_name )")
    .eq("guard_id", guardId)
    .gte("date", start)
    .lte("date", end)
    .order("marked_at", { ascending: false })

  const monthAttendance: AttendanceRow[] = (rows ?? []).map((r) => ({
    id: r.id as string,
    date: r.date as string,
    marked_at: (r.marked_at as string | null) ?? null,
    status: r.status as string,
    latitude: (r.latitude as number | null) ?? null,
    longitude: (r.longitude as number | null) ?? null,
    accuracy_m: (r.accuracy_m as number | null) ?? null,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    site_name: ((r as any).sites?.site_name as string | undefined) ?? null,
  }))

  const presentDaysThisMonth = monthAttendance.filter((r) => r.status === "present").length
  const baseSalary = Number(guard.base_salary) || 0
  const epfPercent = Number(guard.epf_percent ?? 4)
  const esiPercent = Number(guard.esi_percent ?? 25)
  const epfEnabled = (guard.epf_enabled as boolean | null) ?? true
  const esiEnabled = (guard.esi_enabled as boolean | null) ?? true

  const salary = calculateSalary(baseSalary, presentDaysThisMonth, {
    epfPercent,
    esiPercent,
    epfEnabled,
    esiEnabled,
  })

  return {
    id: guard.id as string,
    full_name: guard.full_name as string,
    email: (guard.email as string | null) ?? null,
    phone: (guard.phone as string | null) ?? null,
    base_salary: baseSalary,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    site_name: ((guard as any).sites?.site_name as string | undefined) ?? null,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    site_address: ((guard as any).sites?.address as string | undefined) ?? null,
    shift_start: normalizeTime(guard.shift_start as string | null),
    shift_end: normalizeTime(guard.shift_end as string | null),
    epf_percent: epfPercent,
    esi_percent: esiPercent,
    epf_enabled: epfEnabled,
    esi_enabled: esiEnabled,
    monthAttendance,
    presentDaysThisMonth,
    salary,
  }
}

function normalizeTime(value: string | null): string | null {
  if (!value) return null
  return value.length >= 5 ? value.slice(0, 5) : value
}
