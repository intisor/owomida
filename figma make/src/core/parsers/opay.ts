import { isoDate, toKobo } from "../money"
import type { ExtractedPdf } from "../pdf"
import type { Statement, Txn } from "../types"
import {
  entityFromNarration,
  monthIndex,
  parseAnyDate,
  timeFromNip,
  nipRef,
  toTs,
  txnId,
} from "./shared"

const DATE_RE =
  /^(\d{2})\s+([A-Za-z]{3})\s+(\d{4})\s+(\d{2}):(\d{2}):(\d{2})\s+(\d{2})\s+([A-Za-z]{3})\s+(\d{4})\s*(.*)$/

const TAIL_RE =
  /([\d,]+\.\d{2}|--)\s+([\d,]+\.\d{2}|--)\s+([\d,]+\.\d{2})\s+(Mobile|USSD|Web|POS|ATM|Agent|Bank|App|Card)\s+(\S+)\s*$/

const INTERNAL = [
  "Withdrawal and Payment",
  "Auto-save to OWealth Balance",
  "Spend & Save Deposit",
  "Spend & Save Withdrawal",
  "OWealth Deposit(from Spend & Save)",
  "OWealth Withdrawal",
]

const NOISE =
  /^(Credit Count|Debit Count|Total Credit|Total Debit|Closing Balance|Opening Balance|Account Number|Account Name|Account Statement|Generated on|Period:|Wallet Account|Savings Account|Trans\. Time Value Date.*|Transaction Reference.*)$/

function isNoise(line: string): boolean {
  return (
    NOISE.test(line) ||
    /^₦[\d,]+\.\d{2}$/.test(line) ||
    /^\d+$/.test(line) ||
    /^\d{10}$/.test(line)
  )
}

export function isOpay(lines: string[]): boolean {
  const head = lines.slice(0, 60).join(" ")
  return (
    /OPay/i.test(head) &&
    /(Wallet Account|Account Statement|Transaction Reference)/i.test(head) &&
    /(Debit\(₦\)|Balance After)/i.test(head)
  )
}

function meta(lines: string[], after: string): string | null {
  const i = lines.findIndex((l) => l.toLowerCase().startsWith(after.toLowerCase()))
  if (i < 0) return null
  for (let j = i; j < Math.min(i + 3, lines.length); j++) {
    const candidate = lines[j]
      .slice(j === i ? after.length : 0)
      .replace(/^[:\s-]+/, "")
      .trim()
    if (!candidate) continue
    // OPay prints "Account Name Account Number" as two column headings.
    if (/^(account name|account number|wallet account|savings account|period)/i.test(candidate))
      continue
    return candidate
  }
  return null
}

function summaryValue(lines: string[], label: string): string | null {
  const i = lines.findIndex((l) => l.toLowerCase() === label.toLowerCase())
  if (i < 0) return null
  for (let j = i + 1; j < Math.min(i + 3, lines.length); j++) {
    const next = lines[j].trim()
    if (next) return next
  }
  return null
}

/**
 * OPay prints a narrated row as one dated line with the narration box centred
 * on it: some fragments sit above the date, some below. A naive parser attaches
 * every loose line to the previous row, which loses vendor names like
 * "SKYBRICK HOMES AND REALTORS". These are the strings that begin a new row.
 */
function startsNarration(line: string): boolean {
  return /^(Transfer (from|to)|POS Transfer|Airtime|USSD|Stamp Duty|VAT |Auto-save|Spend & Save|OWealth|Withdrawal and Payment|Bank Charge)/i.test(
    line,
  )
}

export function parseOpay(pdf: ExtractedPdf, statementId: string): Statement {
  const lines = pdf.lines
  const warnings: string[] = []

  // ---- header meta -------------------------------------------------------
  const accountNumber = meta(lines, "Account Number")?.match(/\d{8,12}/)?.[0] ?? ""
  const accountName = (meta(lines, "Account Name") ?? "")
    .replace(/\s+\d{8,12}\s*$/, "")
    .replace(/\s{2,}.*$/, "")
    .trim()

  const periodLine = lines.find((l) => /period/i.test(l) && /\d{4}/.test(l)) ?? ""
  const periodDates = [...periodLine.matchAll(/(\d{2})\s+([A-Za-z]{3})\s+(\d{4})/g)].map(
    (m) => isoDate(Number(m[3]), monthIndex(m[2]) + 1, Number(m[1])),
  )

  const declared = {
    debitCount: Number(summaryValue(lines, "Debit Count") ?? 0) || undefined,
    creditCount: Number(summaryValue(lines, "Credit Count") ?? 0) || undefined,
    debit: toKobo(summaryValue(lines, "Total Debit") ?? ""),
    credit: toKobo(summaryValue(lines, "Total Credit") ?? ""),
    opening: toKobo(summaryValue(lines, "Opening Balance") ?? ""),
    closing: toKobo(summaryValue(lines, "Closing Balance") ?? ""),
  }

  // ---- isolate the wallet table -----------------------------------------
  // The savings pocket prints a second copy of the table header — everything
  // after it is a mirror of wallet sweeps, not new spending.
  let end = lines.length
  const savingsIdx = lines.findIndex((l) => /^Savings Account\b/i.test(l))
  if (savingsIdx > 0) {
    for (let i = savingsIdx; i < lines.length; i++) {
      if (/^Trans\. Time Value Date/i.test(lines[i])) {
        end = i
        break
      }
    }
  }

  const body = lines.slice(0, end)

  const txns: Txn[] = []
  let consumedThrough = -1
  let i = 0

  while (i < body.length) {
    const line = body[i]
    const m = DATE_RE.exec(line)

    if (!m) {
      i += 1
      continue
    }

    // Fragments above the dated line belong to this row, unless they were
    // already claimed as the tail of the row above.
    let prefix = ""
    for (let j = i - 1; j > consumedThrough && j >= 0; j--) {
      const candidate = body[j]
      if (DATE_RE.test(candidate) || isNoise(candidate) || !/[A-Za-z]{2}/.test(candidate)) break
      prefix = candidate + (prefix ? ` ${prefix}` : "")
    }

    const date = isoDate(Number(m[3]), monthIndex(m[2]) + 1, Number(m[1]))
    const time = `${m[4]}:${m[5]}:${m[6]}`
    const head = `${prefix} ${m[10]}`.replace(/\s+/g, " ").trim()

    let matched: RegExpExecArray | null = TAIL_RE.exec(head)
    let rowEnd = i
    let description = matched ? head.slice(0, matched.index) : ""

    if (matched) {
      // Fragments below the date belong to it until the next dated row — but a
      // line that opens a new narration belongs to the row below, not this one.
      for (let j = i + 1; j < body.length; j++) {
        const candidate = body[j]
        if (DATE_RE.test(candidate) || isNoise(candidate) || startsNarration(candidate)) break
        description = `${description} ${candidate}`
        rowEnd = j
      }
    } else {
      // Fallback for statements where the money columns wrap onto later lines.
      let joined = head
      let j = i
      while (j + 1 < body.length && !DATE_RE.test(body[j + 1])) {
        j += 1
        joined = `${joined} ${body[j]}`
        matched = TAIL_RE.exec(joined)
        if (matched) {
          description = joined.slice(0, matched.index)
          rowEnd = j
          break
        }
      }
    }

    consumedThrough = rowEnd
    i = rowEnd + 1

    if (!matched) {
      warnings.push(`Unreadable OPay row on ${date}: ${head.slice(0, 60)}`)
      continue
    }

    const debit = matched[1] === "--" ? 0 : toKobo(matched[1])
    const credit = matched[2] === "--" ? 0 : toKobo(matched[2])
    const balance = toKobo(matched[3])
    const channel = matched[4]
    const ref = matched[5]

    description = description.replace(/\s*\|\s*$/, "").replace(/\s+/g, " ").trim()

    const internal = INTERNAL.some((p) => description.startsWith(p))
    const nip = nipRef(description) ?? (ref.length >= 24 ? ref : null)

    txns.push({
      id: txnId("opay"),
      bank: "OPay",
      date,
      time: timeFromNip(nip) ?? time,
      ts: toTs(date, timeFromNip(nip) ?? time),
      description,
      debit,
      credit,
      balance,
      ref,
      channel,
      internal,
      selfTransfer: false,
      category: "",
      person: entityFromNarration(description),
      hour: Number(time.slice(0, 2)),
    })
  }

  txns.sort((a, b) => a.ts - b.ts)

  const totalDebit = txns.reduce((s, t) => s + t.debit, 0)
  const totalCredit = txns.reduce((s, t) => s + t.credit, 0)
  const debitCount = txns.filter((t) => t.debit > 0).length
  const creditCount = txns.filter((t) => t.credit > 0).length

  if (declared.debit && Math.abs(totalDebit - declared.debit) > 1) {
    warnings.push(
      `OPay debit total mismatch: parsed ${(totalDebit / 100).toFixed(2)} vs statement ${(
        declared.debit / 100
      ).toFixed(2)}`,
    )
  }
  if (declared.credit && Math.abs(totalCredit - declared.credit) > 1) {
    warnings.push(
      `OPay credit total mismatch: parsed ${(totalCredit / 100).toFixed(2)} vs statement ${(
        declared.credit / 100
      ).toFixed(2)}`,
    )
  }

  return {
    id: statementId,
    bank: "OPay",
    fileName: pdf.fileName,
    accountName,
    accountNumber,
    periodStart: periodDates[0] ?? null,
    periodEnd: periodDates[1] ?? null,
    opening: declared.opening ?? 0,
    closing: declared.closing ?? null,
    transactions: txns,
    declared,
    warnings,
  }
}
