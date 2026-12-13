import { categorizeAll, categoryMeta } from "./categorize"
import { fmtN } from "./money"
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

/**
 * Word-order independent owner key, so "INTISOR MAWUPEGO ABDULAWWAL" from the
 * OPay header still matches "ABDULAWWAL INTISOR MAWUPEGO" on the GTBank side.
 */
function ownerKey(name: string): string {
  return name
    .toUpperCase()
    .replace(/[^A-Z ]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .sort()
    .join(" ")
}

/**
 * The NIP pass above needs both statements. When someone uploads a single file
 * the receiving side is missing, so a debit to a name that matches an account
 * holder is still a move between your own accounts — not spending.
 */
function moveToOwnAccounts(statements: Statement[], txns: Txn[]): Kobo {
  const owners = new Set(
    statements
      .map((s) => s.accountName)
      .filter((name): name is string => Boolean(name))
      .map(ownerKey),
  )
  if (!owners.size) return 0

  let moved = 0
  for (const txn of txns) {
    if (txn.selfTransfer || txn.internal || txn.debit <= 0 || !txn.person) continue
    if (owners.has(ownerKey(txn.person))) {
      txn.selfTransfer = true
      moved += txn.debit
    }
  }
  return moved
}

/**
 * OPay's wallet is a pass-through: it prints ₦0.00 opening and closing because
 * every payment is funded by an internal "Withdrawal and Payment" credit out of
 * OWealth or Spend & Save. In that case the month was paid from savings, so the
 * pool has to include the draw or the river closes below zero.
 */
function savingsDrawn(statements: Statement[]): Kobo {
  let drawn = 0
  for (const stmt of statements) {
    if (stmt.bank !== "OPay" || stmt.opening !== 0 || stmt.closing !== 0) continue
    let into = 0
    let out = 0
    for (const txn of stmt.transactions) {
      if (!txn.internal) continue
      into += txn.credit
      out += txn.debit
    }
    drawn += Math.max(0, into - out)
  }
  return drawn
}

function bucketHour(hour: number): { key: string; label: string; color: string } {
  if (hour >= 5 && hour < 12)
    return { key: "morning", label: "Morning · 5am–12pm", color: "#8A8273" }
  if (hour >= 12 && hour < 17)
    return { key: "afternoon", label: "Afternoon · 12pm–5pm", color: "#55606E" }
  if (hour >= 17 && hour < 21)
    return { key: "evening", label: "Evening · 5pm–9pm", color: "#6E6656" }
  return { key: "night", label: "Late night · 9pm–5am", color: "#B4341F" }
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
  const movedOut = moveToOwnAccounts(statements, txns)
  const savings = savingsDrawn(statements)

  const opening =
    options.openingOverride ??
    statements.reduce((sum, s) => sum + s.opening, 0) + savings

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
  // Assign colours after sorting: the biggest counterparty is always first,
  // so a category keeps the same ink from month to month.
  const PEOPLE_INK = [
    "#3D6B80",
    "#5B4B8A",
    "#6E6656",
    "#A9701F",
    "#B4341F",
    "#1F7A6B",
    "#4E7A2E",
    "#4A6FA5",
  ]
  const peopleAll: Slice[] = [...peopleMap.entries()]
    .map(([label, group]) =>
      slice(label, titleCase(label), "#55606E", group, group.reduce((s, t) => s + t.debit, 0)),
    )
    .sort((a, b) => b.total - a.total)
  peopleAll.forEach((person, index) => {
    person.color = PEOPLE_INK[index % PEOPLE_INK.length]
    person.pct = outflow ? (person.total / outflow) * 100 : 0
  })
  const people = peopleAll.slice(0, 10)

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
    detail: `Opening ${fmtN(opening)} + inflow ${fmtN(inflow)} − outflow ${fmtN(outflow)} = ${fmtN(remaining)}.`,
    ok: remaining >= 0,
  })

  if (savings > 0) {
    checks.push({
      label: "Savings funded the month",
      detail: `The OPay wallet opens and closes at ₦0.00, so the ${fmtN(savings)} it spent beyond its inflow came out of OWealth or Spend & Save.`,
      ok: true,
    })
  }

  if (movedOut > 0) {
    checks.push({
      label: "Moved between your accounts",
      detail: `${fmtN(movedOut)} went to an account in your own name, so it stays in the "still yours" column instead of counting as spending.`,
      ok: true,
    })
  }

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
    peopleAll,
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
      [
        ...statements
          .filter((s) => s.closing !== null)
          .map((s) => ({ label: `${s.bank} closing balance`, amount: s.closing ?? 0 })),
        ...(movedOut > 0
          ? [{ label: "Moved to your own accounts", amount: movedOut }]
          : []),
      ],
  }
}
