import { toKobo } from "../money"
import type { ExtractedPdf } from "../pdf"
import type { Statement, Txn } from "../types"
import {
  cleanEntity,
  entityFromNarration,
  nipRef,
  parseAnyDate,
  timeFromNip,
  toTs,
  txnId,
} from "./shared"

const DATE_START =
  /^(\d{1,2}[-/][A-Za-z]{3}[-/]\d{2,4}|\d{1,2}\/\d{1,2}\/\d{4}|\d{4}-\d{2}-\d{2})\b/

const MONEY_G = /[\d,]+\.\d{2}/g

/** Pulls the label's value out of a header block ("Opening balance 12,000.00"). */
function labelled(lines: string[], labels: string[]): string | null {
  for (let i = 0; i < Math.min(lines.length, 80); i++) {
    const line = lines[i]
    for (const label of labels) {
      const re = new RegExp(`${label}\\s*[:\\-]?\\s*([₦\\d,.]+\\.\\d{2})`, "i")
      const m = re.exec(line)
      if (m) return m[1]
    }
  }
  return null
}

function findAccountNumber(lines: string[]): string {
  for (const line of lines.slice(0, 60)) {
    const m = /(?:account\s*(?:no|number)?\.?\s*[:\-]?)\s*(\d[\d*]{6,15})/i.exec(line)
    if (m) return m[1]
    const m2 = /\b(\d{10})\b/.exec(line)
    if (m2) return m2[1]
  }
  return ""
}

function findAccountName(lines: string[]): string {
  for (let i = 0; i < Math.min(lines.length, 40); i++) {
    if (/account\s*(name|holder)/i.test(lines[i])) {
      const inline = lines[i].replace(/.*(name|holder)\s*[:\-]?\s*/i, "").trim()
      if (inline.length > 4) return inline
      const next = lines[i + 1]?.trim()
      if (next && next.length > 4) return next
    }
  }
  return ""
}

export function isUba(lines: string[]): boolean {
  const head = lines.slice(0, 60).join(" ")
  return (
    /United Bank for Africa|UBA/i.test(head) &&
    /(NARRATION|TRANS DATE|CHQ NO)/i.test(head)
  )
}

function parseRows(
  lines: string[],
  bank: string,
  opening: number,
): { txns: Txn[]; unverified: number; lastBalance: number | null } {
  const txns: Txn[] = []
  let unverified = 0
  let previous = opening
  let lastBalance: number | null = null

  let current: string[] | null = null
  let currentDate: string | null = null

  const flush = () => {
    if (!current || !currentDate) return
    const text = current.join(" ").replace(/\s+/g, " ").trim()
    const money = text.match(MONEY_G) ?? []
    if (money.length < 2) {
      current = null
      return
    }

    const balance = toKobo(money[money.length - 1])
    const amount = toKobo(money[money.length - 2])
    const narration = text
      .replace(/((?:[\d,]+\.\d{2}\s*)+)$/, "")
      .replace(DATE_START, "")
      .replace(/^\d{1,2}[-/][A-Za-z]{3}[-/]\d{2,4}\s*/, "")
      .trim()

    if (!amount) {
      current = null
      return
    }

    const delta = balance - previous
    let debit = 0
    let credit = 0
    if (Math.abs(delta + amount) <= 1) debit = amount
    else if (Math.abs(delta - amount) <= 1) credit = amount
    else {
      unverified += 1
      debit = amount
    }
    previous = balance
    lastBalance = balance

    const nip = nipRef(text)
    const time = timeFromNip(nip) ?? "00:00:00"
    const person =
      entityFromNarration(narration) ?? cleanEntity(narration.slice(0, 40))

    txns.push({
      id: txnId(bank),
      bank,
      date: currentDate,
      time,
      ts: toTs(currentDate, time),
      description: narration || text,
      debit,
      credit,
      balance,
      ref: nip ?? "",
      channel: /POS/i.test(narration) ? "POS" : /TRF|NIP|TRANSFER/i.test(narration) ? "NIP" : "Bank",
      internal: /opening balance|brought forward|b\/f|carried forward/i.test(narration),
      selfTransfer: false,
      category: "",
      person,
      hour: Number(time.slice(0, 2)),
    })
    current = null
  }

  for (const raw of lines) {
    const line = raw.trim()
    if (!line) continue
    const dateMatch = DATE_START.exec(line)
    if (dateMatch) {
      flush()
      currentDate = parseAnyDate(dateMatch[1])
      current = [line]
    } else if (current) {
      current.push(line)
    }
  }
  flush()

  return { txns, unverified, lastBalance }
}

export function parseUba(pdf: ExtractedPdf, statementId: string): Statement {
  const lines = pdf.lines
  const opening = toKobo(
    labelled(lines, ["opening balance", "balance b/f", "brought forward", "b/f"]) ?? "0",
  )
  const { txns, unverified, lastBalance } = parseRows(lines, "UBA", opening)

  const warnings: string[] = []
  if (unverified) {
    warnings.push(
      `${unverified} UBA row(s) could not be verified against the running balance.`,
    )
  }
  if (!txns.length) warnings.push("No UBA transactions were readable.")

  txns.sort((a, b) => a.ts - b.ts)

  return {
    id: statementId,
    bank: "UBA",
    fileName: pdf.fileName,
    accountName: findAccountName(lines),
    accountNumber: findAccountNumber(lines),
    periodStart: null,
    periodEnd: null,
    opening,
    closing: lastBalance,
    transactions: txns,
    warnings,
  }
}

/** Best-effort reader for any date-led table we do not have a dedicated adapter for. */
export function parseGeneric(
  pdf: ExtractedPdf,
  statementId: string,
  bank = "Unknown",
): Statement {
  const lines = pdf.lines
  const opening = toKobo(
    labelled(lines, ["opening balance", "balance b/f", "brought forward", "b/f"]) ?? "0",
  )
  const { txns, lastBalance } = parseRows(lines, bank, opening)
  txns.sort((a, b) => a.ts - b.ts)

  return {
    id: statementId,
    bank,
    fileName: pdf.fileName,
    accountName: findAccountName(lines),
    accountNumber: findAccountNumber(lines),
    periodStart: null,
    periodEnd: null,
    opening,
    closing: lastBalance,
    transactions: txns,
    warnings: txns.length
      ? [
          `We used the generic reader for this file — double-check the totals against your bank.`,
        ]
      : ["We could not find a transaction table in this PDF."],
  }
}
