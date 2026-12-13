import { MONTHS, fmtN } from "./money"
import type { Analysis, Slice, Statement, Txn } from "./types"

/**
 * The report UI was designed against a hand-authored `month.json`. This module
 * produces the same shape from a live `Analysis`, so the visual layer never
 * needs to know whether it is looking at the demo month or a real upload.
 */
export interface MonthView {
  meta: {
    title: string
    period: string
    sources: { bank: string; rows: number }[]
  }
  totals: {
    opening: MoneyLine
    inflow: MoneyLine
    pool: MoneyLine
    outflow: MoneyLine
    remaining: MoneyLine
    remainingShare: number
    arithmetic: string
  }
  verdict: { label: string; sentence: string }
  categories: {
    label: string
    kobo: number
    text: string
    count: number
    share: number
    color: string
    note: string
  }[]
  people: {
    rank: number
    label: string
    kobo: number
    text: string
    count: number
    share: number
  }[]
  peopleTail: { label: string; text: string; share: number; count: number; kobo: number }
  time: {
    label: string
    window: string
    kobo: number
    text: string
    count: number
    share: number
    color: string
  }[]
  behaviour: {
    lateNight: { count: number; text: string }
    charges: { count: number; text: string }
    selfTransfer: { count: number; text: string }
    micro: { count: number; kobo: number; text: string; pct: number }
  }
  residual: { label: string; text: string }[]
  checks: { label: string; detail: string }[]
  onboarding: {
    lede: string
    assurances: string[]
    banks: string[]
    receipt: { date: string; description: string; text: string }[]
  }
}

interface MoneyLine {
  kobo: number
  text: string
  label: string
}

const MONTH_FULL = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]

const LEDGER_PEOPLE = [
  "#3D6B80",
  "#5B4B8A",
  "#6E6656",
  "#A9701F",
  "#B4341F",
  "#1F7A6B",
  "#4E7A2E",
  "#4A6FA5",
]

const round1 = (value: number) => Math.round(value * 10) / 10

/** Nouns the demo used, so a generated month reads like the hand-authored one. */
const CATEGORY_NOUN: Record<string, [string, string]> = {
  school: ["payment", "payments"],
  housing: ["payment", "payments"],
  pos: ["withdrawal", "withdrawals"],
  people: ["transfer", "transfers"],
  food: ["purchase", "purchases"],
  clothing: ["purchase", "purchases"],
  electronics: ["purchase", "purchases"],
  airtime: ["top-up", "top-ups"],
  health: ["payment", "payments"],
  bills: ["payment", "payments"],
  subs: ["charge", "charges"],
  charges: ["charge", "charges"],
  betting: ["bet", "bets"],
  family: ["gift", "gifts"],
  transport: ["payment", "payments"],
  other: ["payment", "payments"],
}

function noteFor(slice: Slice): string {
  const [one, many] = CATEGORY_NOUN[slice.key] ?? ["payment", "payments"]
  return `${slice.count} ${slice.count === 1 ? one : many}`
}

function moneyLine(kobo: number, label: string): MoneyLine {
  return { kobo, text: fmtN(kobo), label }
}

function splitDate(iso: string | null): [number, number, number] | null {
  if (!iso) return null
  const [y, m, d] = iso.split("-").map(Number)
  if (!y || !m || !d) return null
  return [y, m, d]
}

function periodLabel(statements: Statement[]): string {
  const starts = statements
    .map((s) => s.periodStart)
    .filter((value): value is string => Boolean(value))
    .sort()
  const ends = statements
    .map((s) => s.periodEnd)
    .filter((value): value is string => Boolean(value))
    .sort()
  const start = splitDate(starts[0] ?? null)
  const end = splitDate(ends[ends.length - 1] ?? null)
  if (!start || !end) return "Statement period"
  const [sy, sm, sd] = start
  const [ey, em, ed] = end
  if (sy === ey && sm === em) return `${sd} – ${ed} ${MONTHS[em - 1]} ${ey}`
  if (sy === ey) return `${sd} ${MONTHS[sm - 1]} – ${ed} ${MONTHS[em - 1]} ${ey}`
  return `${sd} ${MONTHS[sm - 1]} ${sy} – ${ed} ${MONTHS[em - 1]} ${ey}`
}

function titleLabel(statements: Statement[]): string {
  const starts = statements
    .map((s) => s.periodStart)
    .filter((value): value is string => Boolean(value))
    .sort()
  const ends = statements
    .map((s) => s.periodEnd)
    .filter((value): value is string => Boolean(value))
    .sort()
  const start = splitDate(starts[0] ?? null)
  const end = splitDate(ends[ends.length - 1] ?? null)
  if (!start || !end) return "Statement period"
  const [sy, sm] = start
  const [ey, em] = end
  if (sy === ey && sm === em) return `${MONTH_FULL[sm - 1]} ${sy}`
  if (sy === ey) return `${MONTHS[sm - 1]}–${MONTHS[em - 1]} ${ey}`
  return `${MONTHS[sm - 1]} ${sy} – ${MONTHS[em - 1]} ${ey}`
}

function verdictFor(analysis: Analysis): string {
  const top = analysis.categories[0]
  if (!top) return "These statements contain no spending to examine."
  return `${top.label} was the biggest pipe, but ${analysis.micro.count} purchases under ₦5,000 took ${Math.round(analysis.micro.pct)}% of everything that left.`
}

function receiptRows(analysis: Analysis) {
  // Stamp duty and SMS fees repeat every month too, but they are not a habit
  // anyone can change — keep the receipt for spending the user chose.
  const small = analysis.outflows.filter(
    (txn) => txn.debit > 0 && txn.debit < 500_000 && txn.category !== "charges",
  )
  const pool = small.length >= 3 ? small : analysis.outflows.filter((txn) => txn.debit > 0)
  if (!pool.length) return []

  // The receipt is about habit, so lead with the cheapest amount the month
  // repeats and print its two latest occurrences — not three unrelated spends.
  const groups = new Map<string, Txn[]>()
  for (const txn of pool) {
    const key = `${describe(txn)}|${txn.debit}`
    const list = groups.get(key)
    if (list) list.push(txn)
    else groups.set(key, [txn])
  }
  let habit: Txn[] = []
  for (const list of groups.values()) {
    if (list.length < 2) continue
    if (!habit.length || list[0].debit < habit[0].debit) habit = list
  }

  const picks = habit.length >= 2 ? habit.slice(-2) : []
  const fill = pool
    .filter((txn) => !picks.includes(txn))
    .slice(-(3 - picks.length))
    .reverse()
  const source = [...picks, ...fill].slice(0, 3)
  return source.map((txn) => ({
    date: shortDay(txn),
    description: describe(txn),
    text: `−${fmtN(txn.debit)}`,
  }))
}

function shortDay(txn: Txn): string {
  const parsed = splitDate(txn.date)
  if (!parsed) return txn.date
  const [, month, day] = parsed
  return `${day} ${MONTHS[month - 1]}`
}

function describe(txn: Txn): string {
  const raw = txn.person || txn.description.split("|")[0] || txn.description
  const trimmed = raw.replace(/\s+/g, " ").trim()
  // The design's receipt reads "POS · RONKE BOBOLA"; keep the channel only when
  // it tells the reader something the name does not.
  const label = /^pos/i.test(txn.channel ?? "") ? `POS · ${trimmed}` : trimmed
  return label.length > 34 ? `${label.slice(0, 33)}…` : label
}

export function toMonthView(analysis: Analysis): MonthView {
  const { statements } = analysis
  const remainingShare = analysis.remaining < 0 ? 0 : round1(analysis.remainingPct)

  const categories = analysis.categories.map((slice) => ({
    label: slice.label,
    kobo: slice.total,
    text: fmtN(slice.total),
    count: slice.count,
    share: round1(slice.pct),
    color: slice.color,
    note: noteFor(slice),
  }))

  // A statement with no debits would leave the report with an empty first row.
  if (categories.length === 0) {
    categories.push({
      label: "No spending found",
      kobo: 0,
      text: fmtN(0),
      count: 0,
      share: 0,
      color: "#8A8273",
      note: "0 payments",
    })
  }

  const peopleAll = analysis.peopleAll.length ? analysis.peopleAll : analysis.people
  const people = peopleAll.slice(0, 8).map((slice, index) => ({
    rank: index + 1,
    label: slice.label,
    kobo: slice.total,
    text: fmtN(slice.total),
    count: slice.count,
    share: round1(slice.pct),
  }))
  const tail = peopleAll.slice(8)
  const tailTotal = tail.reduce((sum, slice) => sum + slice.total, 0)
  const tailShare = analysis.outflow ? (tailTotal / analysis.outflow) * 100 : 0
  const peopleTail = {
    label: `${tail.length} ${tail.length === 1 ? "other" : "others"}`,
    text: fmtN(tailTotal),
    share: round1(tailShare),
    count: tail.length,
    kobo: tailTotal,
  }

  const time = analysis.timeBuckets.map((slice) => {
    const [label, window] = slice.label.split(" · ")
    return {
      label,
      window: window ?? "",
      kobo: slice.total,
      text: fmtN(slice.total),
      count: slice.count,
      share: round1(slice.pct),
      color: slice.color,
    }
  })

  const chargesCount = analysis.outflows.filter((txn) => txn.category === "charges").length
  const banks = [...new Set(statements.map((s) => s.bank))].filter((bank) => bank !== "Unknown")

  return {
    meta: {
      title: titleLabel(statements),
      period: periodLabel(statements),
      sources: statements.map((s) => ({
        bank: s.bank,
        // OPay prints a wallet mirror for every payment; those are not rows
        // anyone should count as transactions.
        rows: s.transactions.filter((txn) => !txn.internal).length,
      })),
    },
    totals: {
      opening: moneyLine(analysis.opening, "Opening"),
      inflow: moneyLine(analysis.inflow, "Came in"),
      pool: moneyLine(analysis.pool, "Everything that came in"),
      outflow: moneyLine(analysis.outflow, "Left"),
      remaining: moneyLine(analysis.remaining, "Still yours"),
      remainingShare,
      arithmetic: `${fmtN(analysis.opening)} + ${fmtN(analysis.inflow)} − ${fmtN(analysis.outflow)} = ${fmtN(analysis.remaining)}`,
    },
    verdict: { label: "THE VERDICT", sentence: verdictFor(analysis) },
    categories,
    people,
    peopleTail,
    time,
    behaviour: {
      lateNight: { count: analysis.lateNight.count, text: fmtN(analysis.lateNight.total) },
      charges: { count: chargesCount, text: fmtN(analysis.charges) },
      selfTransfer: { count: analysis.selfTransfer.count, text: fmtN(analysis.selfTransfer.total) },
      micro: {
        count: analysis.micro.count,
        kobo: analysis.micro.total,
        text: fmtN(analysis.micro.total),
        pct: round1(analysis.micro.pct),
      },
    },
    residual: analysis.residual.map((item) => ({ label: item.label, text: fmtN(item.amount) })),
    checks: analysis.checks.map((check) => ({ label: check.label, detail: check.detail })),
    onboarding: {
      lede: "Drop the PDFs from every account you own. They are read on this device and never uploaded.",
      assurances: ["0 files", "100% on-device", "₦0 cost"],
      banks: banks.length ? [...banks, "+ more"] : ["OPay", "GTBank", "UBA", "+ more"],
      receipt: receiptRows(analysis),
    },
  }
}

export { LEDGER_PEOPLE }
