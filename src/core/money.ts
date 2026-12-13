import type { Kobo } from "./types"

/** "1,234.56" | "₦1 234.56" | "--" -> integer kobo */
export function toKobo(raw: string | number | null | undefined): Kobo {
  if (raw === null || raw === undefined) return 0
  if (typeof raw === "number") return Math.round(raw * 100)
  const cleaned = raw
    .replace(/[₦,\s]/g, "")
    .replace(/[^\d.\-]/g, "")
  if (!cleaned || cleaned === "--" || cleaned === "-" || cleaned === ".") return 0
  const n = Number.parseFloat(cleaned)
  if (!Number.isFinite(n)) return 0
  return Math.round(n * 100)
}

export function naira(kobo: Kobo): number {
  return kobo / 100
}

const nf = new Intl.NumberFormat("en-NG", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const nf0 = new Intl.NumberFormat("en-NG", {
  maximumFractionDigits: 0,
})

/** ₦237,394.09 */
export function fmtN(kobo: Kobo): string {
  const v = naira(kobo)
  const sign = v < 0 ? "-" : ""
  return `${sign}₦${nf.format(Math.abs(v))}`
}

/** ₦237,394 (no decimals, for dense rows) */
export function fmtN0(kobo: Kobo): string {
  const v = naira(kobo)
  const sign = v < 0 ? "-" : ""
  return `${sign}₦${nf0.format(Math.abs(v))}`
}

/** Compact: ₦237.4k / ₦1.2m */
export function fmtShort(kobo: Kobo): string {
  const v = Math.abs(naira(kobo))
  const sign = kobo < 0 ? "-" : ""
  if (v >= 1_000_000) return `${sign}₦${(v / 1_000_000).toFixed(v >= 10_000_000 ? 0 : 1)}m`
  if (v >= 10_000) return `${sign}₦${(v / 1_000).toFixed(v >= 100_000 ? 0 : 1)}k`
  return `${sign}₦${nf0.format(v)}`
}

export function fmtPct(pct: number, digits = 1): string {
  return `${pct.toFixed(digits)}%`
}

/** "4,000.00" -> 400000 (used when we know a value is money) */
export function moneyOrNull(s: string): Kobo | null {
  if (!/^\s*[\d,]+\.\d{2}\s*$/.test(s)) return null
  return toKobo(s)
}

export const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
]

export function isoDate(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`
}

export function shortDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number)
  if (!y || !m || !d) return iso
  return `${d} ${MONTHS[m - 1]} ${y}`
}
