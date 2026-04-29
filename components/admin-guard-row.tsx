"use client"

import { useState, useTransition } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { deleteGuard, updateGuard } from "@/app/admin/actions"
import { Check, ChevronDown, Loader2, Trash2 } from "lucide-react"

type Site = { id: string; site_name: string }

export type AdminGuardRowData = {
  id: string
  full_name: string | null
  phone: string | null
  email: string | null
  site_id: string | null
  base_salary: number
  epf_percent: number
  esi_percent: number
  epf_enabled: boolean
  esi_enabled: boolean
  shift_start: string | null
  shift_end: string | null
}

export function AdminGuardRow({
  guard,
  sites,
}: {
  guard: AdminGuardRowData
  sites: Site[]
}) {
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [isDeleting, startDelete] = useTransition()
  const [saved, setSaved] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const handleDelete = () => {
    setDeleteError(null)
    startDelete(async () => {
      const res = await deleteGuard(guard.id)
      if (!res.ok) setDeleteError(res.error)
    })
  }

  const currentSite = sites.find((s) => s.id === guard.site_id)?.site_name ?? "Unassigned"

  const onSubmit = (formData: FormData) => {
    startTransition(async () => {
      formData.set("id", guard.id)
      const res = await updateGuard(formData)
      if (res.ok) {
        setSaved(true)
        setTimeout(() => setSaved(false), 1500)
        setOpen(false)
      }
    })
  }

  const shiftLabel =
    guard.shift_start && guard.shift_end
      ? `${formatTime(guard.shift_start)} – ${formatTime(guard.shift_end)}`
      : null

  return (
    <li className="px-4 py-3 md:px-6">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{guard.full_name ?? "Unnamed"}</p>
          <p className="truncate text-xs text-muted-foreground">
            {guard.email ?? "—"} · {currentSite} · ₹{Number(guard.base_salary).toLocaleString("en-IN")}
            {shiftLabel ? ` · ${shiftLabel}` : ""}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5 bg-transparent"
          onClick={() => setOpen((v) => !v)}
        >
          {saved ? (
            <Check className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
          )}
          {saved ? "Saved" : open ? "Close" : "Edit"}
        </Button>
      </div>

      {open && (
        <form
          action={onSubmit}
          className="mt-4 grid gap-3 rounded-md border border-border bg-muted/40 p-3 sm:grid-cols-2"
        >
          <div className="grid gap-1.5">
            <Label htmlFor={`name-${guard.id}`}>Full name</Label>
            <Input id={`name-${guard.id}`} name="full_name" defaultValue={guard.full_name ?? ""} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={`phone-${guard.id}`}>Phone</Label>
            <Input id={`phone-${guard.id}`} name="phone" defaultValue={guard.phone ?? ""} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={`site-${guard.id}`}>Assigned site</Label>
            <select
              id={`site-${guard.id}`}
              name="site_id"
              defaultValue={guard.site_id ?? ""}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">— Unassigned —</option>
              {sites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.site_name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={`salary-${guard.id}`}>Base salary (₹)</Label>
            <Input
              id={`salary-${guard.id}`}
              name="base_salary"
              type="number"
              min={0}
              step={100}
              defaultValue={String(guard.base_salary ?? 0)}
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor={`shift-start-${guard.id}`}>Shift start</Label>
            <Input
              id={`shift-start-${guard.id}`}
              name="shift_start"
              type="time"
              defaultValue={guard.shift_start ?? ""}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={`shift-end-${guard.id}`}>Shift end</Label>
            <Input
              id={`shift-end-${guard.id}`}
              name="shift_end"
              type="time"
              defaultValue={guard.shift_end ?? ""}
            />
          </div>

          <div className="sm:col-span-2 mt-1 grid gap-3 rounded-md border border-dashed border-border p-3 sm:grid-cols-2">
            <div className="grid gap-2">
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor={`epf-pct-${guard.id}`} className="m-0">
                  EPF deduction (%)
                </Label>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    name="epf_enabled"
                    defaultChecked={guard.epf_enabled}
                    className="h-4 w-4 rounded border-input accent-emerald-600"
                  />
                  <span>Enabled</span>
                </label>
              </div>
              <Input
                id={`epf-pct-${guard.id}`}
                name="epf_percent"
                type="number"
                min={0}
                max={100}
                step={0.1}
                defaultValue={String(guard.epf_percent ?? 4)}
              />
            </div>

            <div className="grid gap-2">
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor={`esi-pct-${guard.id}`} className="m-0">
                  ESI deduction (%)
                </Label>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    name="esi_enabled"
                    defaultChecked={guard.esi_enabled}
                    className="h-4 w-4 rounded border-input accent-emerald-600"
                  />
                  <span>Enabled</span>
                </label>
              </div>
              <Input
                id={`esi-pct-${guard.id}`}
                name="esi_percent"
                type="number"
                min={0}
                max={100}
                step={0.1}
                defaultValue={String(guard.esi_percent ?? 25)}
              />
            </div>
            <p className="sm:col-span-2 -mt-1 text-xs text-muted-foreground">
              Deductions apply on the salary after subtracting absent days. Uncheck to skip a deduction for this guard.
            </p>
          </div>

          <div className="sm:col-span-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  className="gap-2 border-red-200 bg-transparent text-red-600 hover:bg-red-50 hover:text-red-700 dark:border-red-900/50 dark:hover:bg-red-950/30"
                  disabled={isDeleting}
                >
                  {isDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                  Remove guard
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Remove {guard.full_name ?? "this guard"}?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This permanently deletes their account, attendance history, and salary data. This action cannot be
                    undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                {deleteError && (
                  <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-400">
                    {deleteError}
                  </p>
                )}
                <AlertDialogFooter>
                  <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={(e) => {
                      e.preventDefault()
                      handleDelete()
                    }}
                    disabled={isDeleting}
                    className="bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-500"
                  >
                    {isDeleting ? "Removing..." : "Yes, remove"}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>

            <Button type="submit" disabled={isPending} className="gap-2">
              {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Save changes
            </Button>
          </div>
        </form>
      )}
    </li>
  )
}

function formatTime(t: string) {
  // Accepts "HH:mm" or "HH:mm:ss" — render as 12h locale-friendly.
  const [hh, mm] = t.split(":")
  const d = new Date()
  d.setHours(Number(hh) || 0, Number(mm) || 0, 0, 0)
  return d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })
}
