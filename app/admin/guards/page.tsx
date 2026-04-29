import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { createClient } from "@/lib/supabase/server"
import { requireRole } from "@/lib/auth"
import { GuardsList, type GuardsListItem } from "@/components/guards-list"

type GuardRow = {
  id: string
  full_name: string | null
  phone: string | null
  email: string | null
  site_id: string | null
  base_salary: number | string | null
  epf_percent: number | string | null
  esi_percent: number | string | null
  epf_enabled: boolean | null
  esi_enabled: boolean | null
  shift_start: string | null
  shift_end: string | null
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  sites: any
}

export default async function GuardsPage() {
  await requireRole("admin")
  const supabase = await createClient()

  const [{ data: guards }, { data: sites }] = await Promise.all([
    supabase
      .from("guards")
      .select(
        "id, full_name, phone, email, site_id, base_salary, epf_percent, esi_percent, epf_enabled, esi_enabled, shift_start, shift_end, sites:site_id ( site_name, address )",
      )
      .order("full_name", { ascending: true }),
    supabase.from("sites").select("id, site_name, address").order("site_name"),
  ])

  const items: GuardsListItem[] = ((guards ?? []) as GuardRow[]).map((g) => ({
    id: g.id,
    full_name: g.full_name,
    phone: g.phone,
    email: g.email,
    site_id: g.site_id,
    base_salary: Number(g.base_salary ?? 0),
    epf_percent: Number(g.epf_percent ?? 4),
    esi_percent: Number(g.esi_percent ?? 25),
    epf_enabled: g.epf_enabled ?? true,
    esi_enabled: g.esi_enabled ?? true,
    shift_start: normalizeTime(g.shift_start),
    shift_end: normalizeTime(g.shift_end),
    site_name: g.sites?.site_name ?? null,
    site_address: g.sites?.address ?? null,
  }))

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Guards</h1>
        <p className="text-sm text-muted-foreground">
          Assign guards to sites, set base salary, deductions and shift hours. Search by name, email, phone, or site.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">All guards</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <GuardsList guards={items} sites={sites ?? []} />
        </CardContent>
      </Card>
    </div>
  )
}

function normalizeTime(value: string | null): string | null {
  if (!value) return null
  // Postgres TIME comes back as "HH:MM:SS"; HTML <input type="time"> wants "HH:MM".
  return value.length >= 5 ? value.slice(0, 5) : value
}
