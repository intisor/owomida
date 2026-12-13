/** Every monetary value in Owomida is an integer number of kobo. */
export type Kobo = number

export type Bank = "OPay" | "GTBank" | "UBA" | "Unknown"

export interface Txn {
  id: string
  bank: string
  /** ISO date, e.g. 2026-11-06 */
  date: string
  /** HH:mm:ss, local statement time */
  time: string
  /** epoch ms, used for sorting + self-transfer windows */
  ts: number
  description: string
  debit: Kobo
  credit: Kobo
  balance: Kobo | null
  ref: string
  channel: string
  /** internal sweep (OWealth, Spend & Save, wallet top-ups) — never real spending */
  internal: boolean
  /** matched to a credit/debit in another statement (money shuffled around) */
  selfTransfer: boolean
  category: string
  /** counterparty, if we could pull one out of the narration */
  person: string | null
  /** 0–23 */
  hour: number
}

export interface DeclaredTotals {
  debit?: Kobo
  credit?: Kobo
  debitCount?: number
  creditCount?: number
  opening?: Kobo
  closing?: Kobo
}

export interface Statement {
  id: string
  bank: string
  fileName: string
  accountName: string
  accountNumber: string
  periodStart: string | null
  periodEnd: string | null
  opening: Kobo
  closing: Kobo | null
  transactions: Txn[]
  declared?: DeclaredTotals
  warnings: string[]
}

export interface Slice {
  key: string
  label: string
  total: Kobo
  count: number
  pct: number
  color: string
  txns: Txn[]
  /** extra context line under the label */
  note?: string
}

export interface Check {
  label: string
  detail: string
  ok: boolean
}

export interface Analysis {
  statements: Statement[]
  txns: Txn[]
  outflows: Txn[]
  inflows: Txn[]
  opening: Kobo
  inflow: Kobo
  pool: Kobo
  outflow: Kobo
  remaining: Kobo
  remainingPct: number
  categories: Slice[]
  people: Slice[]
  /** every counterparty, before the top-10 truncation the UI uses */
  peopleAll: Slice[]
  timeBuckets: Slice[]
  checks: Check[]
  micro: { count: number; total: Kobo; pct: number }
  charges: Kobo
  lateNight: { count: number; total: Kobo }
  biggest: Txn[]
  selfTransfer: { count: number; total: Kobo }
  unparsed: number
  /** where the leftover actually sits, when we know it */
  residual: { label: string; amount: Kobo }[]
}
