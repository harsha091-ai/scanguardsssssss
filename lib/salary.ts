export const WORKING_DAYS = 26
export const DEFAULT_EPF_PERCENT = 4
export const DEFAULT_ESI_PERCENT = 25

export type SalaryConfig = {
  epfPercent?: number
  esiPercent?: number
  epfEnabled?: boolean
  esiEnabled?: boolean
}

export type SalaryBreakdown = {
  baseSalary: number
  perDaySalary: number
  presentDays: number
  absentDays: number
  absentDeduction: number
  earnedAfterAbsence: number
  epfPercent: number
  esiPercent: number
  epfEnabled: boolean
  esiEnabled: boolean
  epf: number
  esi: number
  totalDeductions: number
  finalSalary: number
}

export function calculateSalary(
  baseSalary: number,
  presentDays: number,
  config: SalaryConfig = {},
): SalaryBreakdown {
  const safeBase = Math.max(0, Number(baseSalary) || 0)
  const perDaySalary = safeBase / WORKING_DAYS
  const cappedPresent = Math.min(Math.max(0, presentDays), WORKING_DAYS)
  const absentDays = Math.max(0, WORKING_DAYS - cappedPresent)
  const absentDeduction = perDaySalary * absentDays
  const earnedAfterAbsence = Math.max(0, safeBase - absentDeduction)

  const epfEnabled = config.epfEnabled ?? true
  const esiEnabled = config.esiEnabled ?? true
  const epfPercent = clampPercent(config.epfPercent ?? DEFAULT_EPF_PERCENT)
  const esiPercent = clampPercent(config.esiPercent ?? DEFAULT_ESI_PERCENT)

  const epf = epfEnabled ? earnedAfterAbsence * (epfPercent / 100) : 0
  const esi = esiEnabled ? earnedAfterAbsence * (esiPercent / 100) : 0

  const totalDeductions = absentDeduction + epf + esi
  const finalSalary = Math.max(0, earnedAfterAbsence - epf - esi)

  return {
    baseSalary: safeBase,
    perDaySalary,
    presentDays: cappedPresent,
    absentDays,
    absentDeduction,
    earnedAfterAbsence,
    epfPercent,
    esiPercent,
    epfEnabled,
    esiEnabled,
    epf,
    esi,
    totalDeductions,
    finalSalary,
  }
}

function clampPercent(n: number) {
  if (!Number.isFinite(n)) return 0
  if (n < 0) return 0
  if (n > 100) return 100
  return n
}

export function formatINR(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Math.round(value))
}
