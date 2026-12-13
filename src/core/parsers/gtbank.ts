import { parseAnyDate, toTs, txnId } from "./shared"
import { toKobo } from "../money"
import type { ExtractedPdf } from "../pdf"
import type { Statement, Txn } from "../types"
import { entityFromNarration, nipRef, timeFromNip } from "./shared"

const DATE_RE = /^\d{2}-[A-Za-z]{3}-\d{4}$/
const MONEY_RE = /^[\d,]+\.\d{2}$/
const HEADER_WORDS = new Set([
  "Trans. Date",
  "Value Date",
  "Reference",
  "Debits",
  "Credits",
  "Balance",
  "Originating Branch",
  "Remarks",
])

export function isGtbank(lines: string[]): boolean {
  const head = lines.slice(0, 80).join(" ")
  return (
    /CUSTOMER STATEMENT/i.test(head) &&
    /Originating Branch/i.test(head) &&
    /(GTBank|Guaranty Trust|GTCO|GTCrea8)/i.test(head)
  )
}

function after(lines: string[], label: string): string | null {
  const i = lines.findIndex(
    (l) => l.trim().toLowerCase() === label.toLowerCase(),
  )
  if (i < 0) return null
  for (let j = i + 1; j < Math.min(i + 2, lines.length); j++) {
    const v = lines[j].trim()
    if (v) return v
  }
  return null
}

export function parseGtbank(pdf: ExtractedPdf, statementId: string): Statement {
  const lines = pdf.lines
  const warnings: string[] = []

  const titleIdx = lines.findIndex((l) => /CUSTOMER STATEMENT/i.test(l))
  const accountName =
    titleIdx >= 0
      ? (lines
          .slice(titleIdx + 1, titleIdx + 4)
          .find((l) => /^[A-Z][A-Z\s.'-]{4,}$/.test(l.trim())) ?? "")
      : ""

  const accountNumber = after(lines, "Account No.") ?? ""

  const periodRaw = after(lines, "Statement Period") ?? ""
  const periodDates = periodRaw.match(/\d{2}-[A-Za-z]{3}-\d{4}/g) ?? []
  const periodStart = periodDates[0] ? parseAnyDate(periodDates[0]) : null
  const periodEnd = periodDates[1] ? parseAnyDate(periodDates[1]) : null

  const opening = toKobo(after(lines, "Opening Balance") ?? "0")

  const txns: Txn[] = []
  let previousBalance = opening
  let unverified = 0

  let i = 0
  while (i < lines.length - 1) {
    if (!DATE_RE.test(lines[i].trim()) || !DATE_RE.test(lines[i + 1].trim())) {
      i += 1
      continue
    }

    const date = parseAnyDate(lines[i].trim())
    if (!date) {
      i += 1
      continue
    }

    const block: string[] = []
    let j = i + 2
    while (j < lines.length) {
      const current = lines[j].trim()
      const next = lines[j + 1]?.trim() ?? ""
      if (DATE_RE.test(current) && DATE_RE.test(next)) break
      if (HEADER_WORDS.has(current)) {
        j += 1
        continue
      }
      block.push(current)
      j += 1
    }

    const moneyIdx: number[] = []
    block.forEach((line, idx) => {
      if (MONEY_RE.test(line)) moneyIdx.push(idx)
    })

    if (moneyIdx.length < 2) {
      warnings.push(`GTBank row on ${date} had no readable amounts.`)
      i = j
      continue
    }

    const balance = toKobo(block[moneyIdx[moneyIdx.length - 1]])
    const amount = toKobo(block[moneyIdx[moneyIdx.length - 2]])

    const remarks = block
      .slice(moneyIdx[moneyIdx.length - 1] + 1)
      .filter((l) => l && !/^\d{3}\s+[A-Z\s]+$/.test(l))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim()

    const delta = balance - previousBalance
    let debit = 0
    let credit = 0
    if (Math.abs(delta + amount) <= 1) debit = amount
    else if (Math.abs(delta - amount) <= 1) credit = amount
    else {
      unverified += 1
      debit = amount
    }
    previousBalance = balance

    const refLine = block.find((l) => l.startsWith("'"))
    const ref = refLine?.replace(/^'/, "") ?? ""
    const nip = nipRef(remarks) ?? nipRef(block.join(" "))
    const time = timeFromNip(nip) ?? timeFromNip(ref) ?? "00:00:00"

    txns.push({
      id: txnId("gtb"),
      bank: "GTBank",
      date,
      time,
      ts: toTs(date, time),
      description: remarks || block.slice(0, 3).join(" "),
      debit,
      credit,
      balance,
      ref: nip ?? ref,
      channel: /POS/i.test(remarks) ? "POS" : /Instant Payment/i.test(remarks) ? "NIP" : "Bank",
      internal: false,
      selfTransfer: false,
      category: "",
      person: entityFromNarration(remarks),
      hour: Number(time.slice(0, 2)),
    })

    i = j
  }

  if (unverified > 0) {
    warnings.push(
      `${unverified} GTBank row(s) could not be verified against the running balance.`,
    )
  }
  if (!txns.length) warnings.push("No GTBank transactions were readable.")

  txns.sort((a, b) => a.ts - b.ts)

  return {
    id: statementId,
    bank: "GTBank",
    fileName: pdf.fileName,
    accountName,
    accountNumber,
    periodStart,
    periodEnd,
    opening,
    closing: txns.length ? previousBalance : null,
    transactions: txns,
    warnings,
  }
}
