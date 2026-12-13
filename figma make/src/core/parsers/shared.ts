import { isoDate, MONTHS, toKobo } from "../money"

let counter = 0
export function txnId(bank: string): string {
  counter += 1
  return `${bank.toLowerCase().replace(/\s+/g, "")}-${Date.now().toString(36)}-${counter}`
}

export function monthIndex(name: string): number {
  const clean = name.slice(0, 3).toLowerCase()
  return MONTHS.findIndex((m) => m.toLowerCase() === clean)
}

/** Accepts 06-Nov-2026, 06/11/2026, 2026-11-06, "06 Nov 2026" */
export function parseAnyDate(raw: string): string | null {
  const s = raw.trim()

  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
  if (m) return isoDate(+m[1], +m[2], +m[3])

  m = /^(\d{1,2})[-/\s]([A-Za-z]{3,})[-/\s](\d{2,4})$/.exec(s)
  if (m) {
    const mi = monthIndex(m[2])
    if (mi >= 0) {
      let year = Number(m[3])
      if (year < 100) year += 2000
      return isoDate(year, mi + 1, Number(m[1]))
    }
  }

  m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(s)
  if (m) {
    const a = Number(m[1])
    const b = Number(m[2])
    // Nigerian statements are D/M/Y. If the first part cannot be a day, swap.
    const day = a > 12 && b <= 12 ? a : b > 12 && a <= 12 ? b : a
    const month = day === a ? b : a
    return isoDate(Number(m[3]), month, day)
  }

  return null
}

/**
 * NIP session references carry the real clock time even when the bank only
 * prints a date column:
 *   000013 + YY MM DD HH MM SS + 12 digit sequence
 *   100004 + YY MM DD HH MM SS + 12 digit sequence
 */
export function nipRef(text: string): string | null {
  const m = /\b((?:000013|100004|100033)\d{24})\b/.exec(text)
  return m ? m[1] : null
}

export function timeFromNip(ref: string | null): string | null {
  if (!ref) return null
  const body = ref.slice(6, 18)
  if (body.length !== 12) return null
  const yy = Number(body.slice(0, 2))
  const mm = Number(body.slice(2, 4))
  const dd = Number(body.slice(4, 6))
  const hh = Number(body.slice(6, 8))
  const mi = Number(body.slice(8, 10))
  const ss = Number(body.slice(10, 12))
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return null
  if (hh > 23 || mi > 59 || ss > 59) return null
  void yy
  return `${String(hh).padStart(2, "0")}:${String(mi).padStart(2, "0")}:${String(ss).padStart(2, "0")}`
}

export function toTs(date: string, time: string): number {
  const [y, m, d] = date.split("-").map(Number)
  const [hh, mm, ss] = time.split(":").map(Number)
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, ss || 0).getTime()
}

export const BANK_WORDS = [
  "GUARANTY",
  "GTBANK",
  "GTB",
  "OPAY",
  "MONIE POINT",
  "MONIEPOINT",
  "PALMPAY",
  "KUDA",
  "ACCESS",
  "ZENITH",
  "UBA",
  "FIRST BANK",
  "FIRSTBANK",
  "FCMB",
  "WEMA",
  "STERLING",
  "UNION BANK",
  "POLARIS",
  "FIDELITY",
  "STANBIC",
  "PROVIDEUS",
  "CARBON",
  "FAIRMONEY",
  "9PSB",
  "PAGA",
  "MOBILE",
  "USSD",
  "POS",
]

const CITY_SUFFIX =
  /(LAGOS|AKURE|IBADAN|ABUJA|KANO|KADUNA|ILORIN|ENUGU|OWERRI|ABEOKUTA|OSOGBO|ONITSHA|JOS|MAIDUGURI)$/

const VOCAB_NOISE = new Set([
  "POS",
  "PUR",
  "WD",
  "TRF",
  "NIP",
  "REF",
  "SELF",
  "VIA",
  "CASH",
  "WITHDRAWAL",
  "PAYMENT",
  "TRANSFER",
  "OUTWARD",
  "INSTANT",
  "BETWEEN",
  "CUSTOMERS",
  "WEB",
  "PURCHASE",
  "TRANSACTION",
  "LANG",
  "ONNG",
  "NG",
  "THE",
  "AND",
  "TO",
  "FROM",
  "ACCOUNT",
  "CARD",
  "DEBIT",
  "CREDIT",
])

/** "PREAkure" -> "PRE Akure" so the city suffix can be removed. */
export function splitCamel(input: string): string {
  return input.replace(/([a-z])([A-Z])/g, "$1 $2")
}

/** Strips bank names, account numbers and reference noise out of a counterparty. */
export function cleanEntity(raw: string): string | null {
  const words = splitCamel(raw)
    .toUpperCase()
    .replace(/[^A-Z\s'-]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .filter((w) => !VOCAB_NOISE.has(w))
    .filter((w) => !BANK_WORDS.includes(w))
    .map((w) => w.replace(CITY_SUFFIX, ""))
    .filter((w) => w.length > 1)

  const name = words.slice(0, 3).join(" ")
  return name.length >= 3 ? name : null
}

/**
 * Pulls the actual human/business out of very different narration styles:
 *   OPay : "Transfer to MOJISOLA YETUNDE OSUNKOYA | PalmPay | 9033325860"
 *   GTB  : "POS PUR BOBOLA RONKE ELIZABETH LAGOS LANG 683646"
 *   GTB  : "OUTWARD TRANSFER TO OPAY - AKPAN VICTOR HARRISON"
 */
export function entityFromNarration(desc: string): string | null {
  const d = splitCamel(desc).replace(/\s+/g, " ").trim()

  let m = /transfer to (.+?)(?:\s*\||$)/i.exec(d)
  if (m) return cleanEntity(m[1])

  m = /pos transfer\s*[-–]\s*(.+?)(?:\s*\||$)/i.exec(d)
  if (m) return cleanEntity(m[1])

  m =
    /outward transfer to (?:opay|moniemfb|moniepoint|palmpay|gtbank|uba|access|zenith|kuda)\s*[-–]\s*(.+)$/i.exec(
      d,
    )
  if (m) {
    const rest = m[1].replace(/^pos transfer\s*[-–]\s*/i, "")
    return entityFromNarration(rest) ?? cleanEntity(rest)
  }

  m = /pos wd (.+)$/i.exec(d)
  if (m) return cleanEntity(m[1])

  m = /pos pur (?:opay |monie ?point |palmpay )?(.+)$/i.exec(d)
  if (m) return cleanEntity(m[1])

  m = /^(?:akara|trouser|bread|gas|pepper|beans|eggs?|pepsi)\s+to\s+\w+\s*[-–]\s*(.+)$/i.exec(d)
  if (m) return cleanEntity(m[1])

  return null
}

/** "ADEWUYI ABDULWAJEED ADELAJA" -> "Adewuyi Abdulwajeel Adelaja" */
export function titleCase(name: string): string {
  if (name === "Unlabelled / POS") return name
  return name
    .toLowerCase()
    .split(" ")
    .map((word) => {
      if (word.length <= 3 && /^[a-z]+$/.test(word) && !["the", "and"].includes(word)) {
        return word.toUpperCase()
      }
      return word.replace(/^[a-z]/, (c) => c.toUpperCase())
    })
    .join(" ")
}

/** Loose comparison key: ignores every space, so "RON KE" === "RONKE". */
export function nameKey(name: string | null): string {
  if (!name) return ""
  return name.toUpperCase().replace(/[^A-Z0-9]/g, "")
}

export function sum(ns: number[]): number {
  return ns.reduce((a, b) => a + b, 0)
}

export function declaredMoney(text: string): number {
  return toKobo(text)
}
