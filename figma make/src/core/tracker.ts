import type { Kobo, Statement, Txn } from "./types"

const STORAGE_KEY = "owomida.tracker.v1"

export interface BudgetMap {
  [category: string]: Kobo
}

export interface TrackerState {
  manualTxns: Txn[]
  budgets: BudgetMap
}

const DEFAULT_STATE: TrackerState = {
  manualTxns: [],
  budgets: {},
}

export function loadTrackerState(): TrackerState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULT_STATE }
    const parsed = JSON.parse(raw) as Partial<TrackerState>
    return {
      manualTxns: Array.isArray(parsed.manualTxns) ? parsed.manualTxns : [],
      budgets: parsed.budgets && typeof parsed.budgets === "object" ? parsed.budgets : {},
    }
  } catch {
    return { ...DEFAULT_STATE }
  }
}

export function saveTrackerState(state: TrackerState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function createManualTxn(input: {
  kind: "expense" | "income"
  amountNaira: number
  description: string
  category: string
  date?: string
  person?: string
}): Txn {
  const now = new Date()
  const date = input.date || now.toISOString().slice(0, 10)
  const time = now.toTimeString().slice(0, 8)
  const ts = new Date(`${date}T${time}`).getTime() || now.getTime()
  const kobo = Math.max(0, Math.round(input.amountNaira * 100))

  return {
    id: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    bank: "Manual log",
    date,
    time,
    ts,
    description: input.description.trim() || (input.kind === "expense" ? "Cash expense" : "Income"),
    debit: input.kind === "expense" ? kobo : 0,
    credit: input.kind === "income" ? kobo : 0,
    balance: null,
    ref: `MAN-${Date.now().toString(36).toUpperCase()}`,
    channel: "Manual",
    internal: false,
    selfTransfer: false,
    category: input.kind === "income" ? "income" : input.category || "other",
    person: input.person?.trim() || null,
    hour: now.getHours(),
  }
}

/** Wraps manual entries as a virtual Statement so analyze() merges them natively. */
export function buildManualStatement(txns: Txn[]): Statement | null {
  if (!txns.length) return null
  const sorted = [...txns].sort((a, b) => a.ts - b.ts)
  return {
    id: "manual-tracker",
    bank: "Manual log",
    fileName: "manual-ledger",
    accountName: "Personal Cash & Manual Log",
    accountNumber: "LOCAL",
    periodStart: sorted[0].date,
    periodEnd: sorted[sorted.length - 1].date,
    opening: 0,
    closing: null,
    transactions: sorted,
    warnings: [],
  }
}

export function computeRunwayStats(pool: Kobo, outflow: Kobo, remaining: Kobo, txns: Txn[]) {
  const dates = txns.map((t) => t.ts).filter((n) => Number.isFinite(n))
  const spanDays =
    dates.length >= 2
      ? Math.max(1, Math.round((Math.max(...dates) - Math.min(...dates)) / 86_400_000) + 1)
      : 30
  const dailyBurn = Math.round(outflow / spanDays)
  const savingsRate = pool > 0 ? Math.max(-100, Math.min(100, ((pool - outflow) / pool) * 100)) : 0
  const runwayDays = dailyBurn > 0 && remaining > 0 ? Math.floor(remaining / dailyBurn) : null
  return { spanDays, dailyBurn, savingsRate, runwayDays }
}
