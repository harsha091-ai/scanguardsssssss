"use server"

import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { revalidatePath } from "next/cache"

async function ensureAdmin() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error("Not signed in")
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single()
  if (profile?.role !== "admin") throw new Error("Admin access required")
  return { supabase, user }
}

export async function createSite(formData: FormData) {
  const siteName = String(formData.get("site_name") ?? "").trim()
  const address = String(formData.get("address") ?? "").trim()
  if (!siteName) return { ok: false, error: "Site name is required" } as const

  const { supabase } = await ensureAdmin()
  const { error } = await supabase.from("sites").insert({
    site_name: siteName,
    address: address || null,
  })
  if (error) return { ok: false, error: error.message } as const
  revalidatePath("/admin/sites")
  revalidatePath("/admin")
  revalidatePath("/auth/sign-up")
  return { ok: true } as const
}

export async function deleteSite(id: string) {
  const { supabase } = await ensureAdmin()
  const { error } = await supabase.from("sites").delete().eq("id", id)
  if (error) return { ok: false, error: error.message } as const
  revalidatePath("/admin/sites")
  revalidatePath("/auth/sign-up")
  return { ok: true } as const
}

function clampPercent(n: number) {
  if (!Number.isFinite(n)) return 0
  if (n < 0) return 0
  if (n > 100) return 100
  return n
}

export async function updateGuard(formData: FormData) {
  const id = String(formData.get("id") ?? "")
  const fullName = String(formData.get("full_name") ?? "").trim()
  const phone = String(formData.get("phone") ?? "").trim()
  const siteId = String(formData.get("site_id") ?? "")
  const baseSalaryRaw = String(formData.get("base_salary") ?? "0")
  const baseSalary = Number(baseSalaryRaw)
  const epfPercent = clampPercent(Number(formData.get("epf_percent") ?? 4))
  const esiPercent = clampPercent(Number(formData.get("esi_percent") ?? 25))
  const epfEnabled = formData.get("epf_enabled") === "on"
  const esiEnabled = formData.get("esi_enabled") === "on"
  const shiftStartRaw = String(formData.get("shift_start") ?? "").trim()
  const shiftEndRaw = String(formData.get("shift_end") ?? "").trim()

  if (!id) return { ok: false, error: "Missing guard id" } as const

  const { supabase } = await ensureAdmin()
  const { error } = await supabase
    .from("guards")
    .update({
      full_name: fullName || undefined,
      phone: phone || null,
      site_id: siteId || null,
      base_salary: Number.isFinite(baseSalary) ? baseSalary : 0,
      epf_percent: epfPercent,
      esi_percent: esiPercent,
      epf_enabled: epfEnabled,
      esi_enabled: esiEnabled,
      shift_start: shiftStartRaw || null,
      shift_end: shiftEndRaw || null,
    })
    .eq("id", id)
  if (error) return { ok: false, error: error.message } as const

  revalidatePath("/admin/guards")
  revalidatePath("/admin")
  return { ok: true } as const
}

export async function deleteGuard(guardId: string) {
  if (!guardId) return { ok: false, error: "Missing guard id" } as const

  const { user } = await ensureAdmin()
  if (user.id === guardId) {
    return { ok: false, error: "You cannot delete your own account." } as const
  }

  let admin
  try {
    admin = createAdminClient()
  } catch {
    return { ok: false, error: "Server is missing Supabase service role key." } as const
  }

  // Safety: only allow deleting users whose profile.role is 'guard'.
  const { data: target, error: lookupErr } = await admin
    .from("profiles")
    .select("role")
    .eq("id", guardId)
    .single()

  if (lookupErr) return { ok: false, error: lookupErr.message } as const
  if (!target) return { ok: false, error: "Guard not found." } as const
  if (target.role !== "guard") {
    return { ok: false, error: "Only guard accounts can be removed from this page." } as const
  }

  // Delete the auth user. Cascade FKs clean up profiles, guards, and attendance.
  const { error } = await admin.auth.admin.deleteUser(guardId)
  if (error) return { ok: false, error: error.message } as const

  revalidatePath("/admin/guards")
  revalidatePath("/admin")
  return { ok: true } as const
}
