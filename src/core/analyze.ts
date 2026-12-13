import { categorizeAll, categoryMeta } from "./categorize"
import { titleCase } from "./parsers/shared"
import type { Check, Kobo, Slice, Statement, Txn, Analysis } from "./types"

const FIFTEEN_MIN = 15 * 60 * 1000

function slice(key: string, label: string, color: string, txns: Txn[], total: Kobo): Slice {
  const count = txns.length
  return { key, label, color, txns, count, total, pct: 0 }
}

/**
 * The money you move between your own accounts is not income and not spending.
 * Prefer the 30-digit NIP session id (a 1:1 fingerprint), then fall back to an
 * amount + time window match.
 */
export function neutralizeSelfTransfers(txns: Txn[]): { count: number; total: Kobo } {
  const candidates = txns.filter((t) => !t.internal)
  const debits = candidates.filter((t) => t.debit > 0 && !t.selfTransfer)
  const credits = candidates.filter((t) => t.credit > 0 && !t.selfTransfer)

  let count = 0
  let total = 0

  const pair = (d: Txn, c: Txn) => {
    d.selfTransfer = true
    c.selfTransfer = true
    count += 1
    total += d.debit
  }

  // Pass 1 — exact reference match
  for (const debit of debits) {
    if (debit.selfTransfer || debit.ref.length < 12) continue
    const match = credits.find(
      (c) => !c.selfTransfer && c.ref && c.ref === debit.ref && c.bank !== debit.bank,
    )
    if (match) pair(debit, match)
  }

  // Pass 2 — same principal, other bank, within 15 minutes
  for (const debit of debits) {
    if (debit.selfTransfer) continue
    const match = credits.find(
      (c) =>
        !c.selfTransfer &&
        c.bank !== debit.bank &&
        Math.abs(c.credit - debit.debit) <= 1 &&
        Math.abs(c.ts - debit.ts) <= FIFTEEN_MIN,
    )
    if (match) pair(debit, match)
  }

  return { count, total }
}

function bucketHour(hour: number): { key: string; label: string; color: string } {
  if (hour >= 5 && hour < 12)
    return { key: "morning", label: "Morning · 5am–12pm", color: "#38bdf8" }
  if (hour >= 12 && hour < 17)
    return { key: "afternoon", label: "Afternoon · 12pm–5pm", color: "#f59e0b" }
  if (hour >= 17 && hour < 21)
    return { key: "evening", label: "Evening · 5pm–9pm", color: "#f97316" }
  return { key: "night", label: "Late night · 9pm–5am", color: "#ef4444" }
}

export function analyze(
  statements: Statement[],
  options: {
    openingOverride?: Kobo
    residual?: { label: string; amount: Kobo }[]
    overrides?: Record<string, string>
  } = {},
): Analysis {
  const txns = statements.flatMap((s) => s.transactions)
  categorizeAll(txns, options.overrides)

  const selfTransfer = neutralizeSelfTransfers(txns)

  const opening =
    options.openingOverride ?? statements.reduce((sum, s) => sum + s.opening, 0)

  const real = txns.filter((t) => !t.internal && !t.selfTransfer)
  const outflows = real.filter((t) => t.debit > 0).sort((a, b) => a.ts - b.ts)
  const inflows = real.filter((t) => t.credit > 0).sort((a, b) => a.ts - b.ts)

  const inflow = inflows.reduce((s, t) => s + t.credit, 0)
  const outflow = outflows.reduce((s, t) => s + t.debit, 0)
  const pool = opening + inflow
  const remaining = pool - outflow

  // ---- categories -------------------------------------------------------
  const catMap = new Map<string, Txn[]>()
  for (const txn of outflows) {
    const key = txn.category || "other"
    if (!catMap.has(key)) catMap.set(key, [])
    catMap.get(key)!.push(txn)
  }
  const categories: Slice[] = [...catMap.entries()]
    .map(([key, group]) => {
      const meta = categoryMeta(key)
      return slice(key, meta.label, meta.color, group, group.reduce((s, t) => s + t.debit, 0))
    })
    .sort((a, b) => b.total - a.total)
  for (const c of categories) c.pct = outflow ? (c.total / outflow) * 100 : 0

  // ---- people -----------------------------------------------------------
  const peopleMap = new Map<string, Txn[]>()
  for (const txn of outflows) {
    const label = txn.person ?? "Unlabelled / POS"
    if (!peopleMap.has(label)) peopleMap.set(label, [])
    peopleMap.get(label)!.push(txn)
  }
  const people = [...peopleMap.entries()]
    .map(([label, group], index) =>
      slice(
        `person-${index}`,
        titleCase(label),
        ["#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4", "#10b981", "#ec4899", "#f97316"][index % 7],
        group,
        group.reduce((s, t) => s + t.debit, 0),
      ),
    )
    .sort((a, b) => b.total - a.total)
    .slice(0, 10)
  for (const p of people) p.pct = outflow ? (p.total / outflow) * 100 : 0

  // ---- time of day ------------------------------------------------------
  const timeMap = new Map<string, { label: string; color: string; txns: Txn[] }>()
  for (const txn of outflows) {
    const b = bucketHour(txn.hour)
    if (!timeMap.has(b.key)) timeMap.set(b.key, { label: b.label, color: b.color, txns: [] })
    timeMap.get(b.key)!.txns.push(txn)
  }
  const order = ["morning", "afternoon", "evening", "night"]
  const timeBuckets = [...timeMap.entries()]
    .sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]))
    .map(([key, b]) =>
      slice(key, b.label, b.color, b.txns, b.txns.reduce((s, t) => s + t.debit, 0)),
    )
  for (const b of timeBuckets) b.pct = outflow ? (b.total / outflow) * 100 : 0

  // ---- behavioural stats ------------------------------------------------
  const microTxns = outflows.filter((t) => t.debit <= 500_000)
  const microTotal = microTxns.reduce((s, t) => s + t.debit, 0)

  const lateNight = outflows.filter((t) => t.hour >= 21 || t.hour < 4)
  const lateNightTotal = lateNight.reduce((s, t) => s + t.debit, 0)

  const charges = outflows
    .filter((t) => t.category === "charges")
    .reduce((s, t) => s + t.debit, 0)

  const biggest = [...outflows].sort((a, b) => b.debit - a.debit).slice(0, 5)

  // ---- integrity checks -------------------------------------------------
  const checks: Check[] = []

  for (const stmt of statements) {
    if (stmt.bank === "OPay" && stmt.declared?.debit) {
      const parsed = stmt.transactions.reduce((s, t) => s + t.debit, 0)
      const ok = Math.abs(parsed - stmt.declared.debit) <= 1
      checks.push({
        label: `${stmt.bank} totals`,
        detail: ok
          ? `Every parsed row adds up to the statement's ₦${(stmt.declared.debit / 100).toLocaleString("en-NG", { minimumFractionDigits: 2 })} debit total.`
          : `Parsed ₦${(parsed / 100).toFixed(2)} vs statement ₦${(stmt.declared.debit / 100).toFixed(2)}.`,
        ok,
      })
    }
    if (stmt.bank === "GTBank") {
      const bad = stmt.warnings.filter((w) => /verified against the running balance/.test(w))
      checks.push({
        label: `${stmt.bank} running balance`,
        detail:
          bad.length === 0
            ? `${stmt.transactions.length} rows each reconcile with the printed balance column.`
            : bad.join(" "),
        ok: bad.length === 0,
      })
    }
  }

  checks.push({
    label: "Self-transfers removed",
    detail: selfTransfer.count
      ? `${selfTransfer.count} matching debit/credit pair${selfTransfer.count > 1 ? "s" : ""} cancelled out — ₦${(selfTransfer.total / 100).toLocaleString("en-NG", { minimumFractionDigits: 2 })} of fake income.`
      : "No cross-bank self-transfers were found in these files.",
    ok: true,
  })

  checks.push({
    label: "Pool arithmetic",
    detail: `Opening ₦${(opening / 100).toFixed(2)} + inflow ₦${(inflow / 100).toFixed(2)} − outflow ₦${(outflow / 100).toFixed(2)} = ₦${(remaining / 100).toFixed(2)}.`,
    ok: remaining >= 0,
  })

  const unparsed = statements.reduce((s, st) => s + st.warnings.length, 0)

  return {
    statements,
    txns,
    outflows,
    inflows,
    opening,
    inflow,
    pool,
    outflow,
    remaining,
    remainingPct: pool ? (remaining / pool) * 100 : 0,
    categories,
    people,
    timeBuckets,
    checks,
    micro: {
      count: microTxns.length,
      total: microTotal,
      pct: outflow ? (microTotal / outflow) * 100 : 0,
    },
    charges,
    lateNight: { count: lateNight.length, total: lateNightTotal },
    biggest,
    selfTransfer,
    unparsed,
    residual:
      options.residual ??
      statements
        .filter((s) => s.closing !== null)
        .map((s) => ({ label: `${s.bank} closing balance`, amount: s.closing ?? 0 })),
  }
}
