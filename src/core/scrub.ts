/* On-device PDF layout scrubber for Owomida.
 * Extracts at most the first 15 non-empty lines and replaces account numbers,
 * names, emails, phone numbers, addresses, dates, and real currency figures
 * before anything can leave the user's device.
 */

export interface ScrubbedLayoutSample {
  bankGuess: string
  lineCount: number
  sampleText: string
  maskedCount: number
}

const MAX_LINES = 15
const MAX_LINE_LEN = 140

const LABEL_VALUE_RE =
  /^(\s*(?:account\s*name|customer\s*name|holder|name|beneficiary|address|branch\s*address|home\s*address)\s*[:\-]\s*)(.+)$/i
const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g
const PHONE_RE = /(?:\+?234[\s-]?\d{3}[\s-]?\d{3}[\s-]?\d{4}|\b0[789][01]\d[\s-]?\d{3}[\s-]?\d{4}\b)/g
const NAIRA_AMOUNT_RE = /(?:₦|NGN\s*)\s*[\d,]+(?:\.\d{2})?/gi
const DECIMAL_AMOUNT_RE = /\b\d{1,3}(?:,\d{3})*\.\d{2}\b/g
const ACCOUNT_OR_REF_RE = /\b[A-Z0-9]*\d{8,}[A-Z0-9]*\b/gi
const DATE_DMY_RE = /\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/g
const DATE_ISO_RE = /\b\d{4}-\d{2}-\d{2}\b/g
const DATE_WORD_RE = /\b\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{2,4}\b/gi

const BANK_HINTS: Array<[string, RegExp]> = [
  ["Access Bank", /access\s*bank/i],
  ["Zenith Bank", /zenith\s*bank/i],
  ["First Bank", /first\s*bank|firstbank/i],
  ["Kuda", /\bkuda\b/i],
  ["Moniepoint", /moniepoint/i],
  ["PalmPay", /palmpay/i],
  ["Fidelity Bank", /fidelity\s*bank/i],
  ["FCMB", /\bfcmb\b/i],
  ["Stanbic IBTC", /stanbic/i],
  ["Sterling Bank", /sterling\s*bank/i],
  ["Wema / ALAT", /\bwema\b|\balat\b/i],
  ["Union Bank", /union\s*bank/i],
  ["OPay", /\bopay\b/i],
  ["GTBank", /gtbank|guaranty\s*trust/i],
  ["UBA", /\buba\b|united\s*bank\s*for\s*africa/i],
]

export function guessBankFromLines(lines: string[]): string {
  const head = lines.slice(0, 30).join(" ")
  for (const [name, re] of BANK_HINTS) {
    if (re.test(head)) return name
  }
  return "Unknown"
}

export function scrubLine(raw: string): { line: string; replacements: number } {
  let line = String(raw || "").replace(/\s+/g, " ").trim().slice(0, MAX_LINE_LEN)
  let replacements = 0

  const countAndReplace = (re: RegExp, replacement: string) => {
    line = line.replace(re, () => {
      replacements += 1
      return replacement
    })
  }

  // Mask values on explicit personal-info labels first (preserves header label for parser work)
  if (LABEL_VALUE_RE.test(line)) {
    line = line.replace(LABEL_VALUE_RE, (_m, label: string) => {
      replacements += 1
      return `${label}[redacted]`
    })
    return { line, replacements }
  }

  countAndReplace(EMAIL_RE, "[email]")
  countAndReplace(PHONE_RE, "[phone]")
  countAndReplace(NAIRA_AMOUNT_RE, "₦12,345.67")
  countAndReplace(DECIMAL_AMOUNT_RE, "12,345.67")
  countAndReplace(DATE_ISO_RE, "YYYY-MM-DD")
  countAndReplace(DATE_DMY_RE, "DD/MM/YYYY")
  countAndReplace(DATE_WORD_RE, "DD Mon YYYY")
  countAndReplace(ACCOUNT_OR_REF_RE, "[id_masked]")

  return { line, replacements }
}

export function buildLayoutSample(
  lines: string[],
  maxLines = MAX_LINES,
): ScrubbedLayoutSample {
  const bankGuess = guessBankFromLines(lines)
  const nonEmpty = lines.map((l) => l.trim()).filter(Boolean).slice(0, maxLines)
  let maskedCount = 0
  const scrubbed = nonEmpty.map((raw) => {
    const res = scrubLine(raw)
    maskedCount += res.replacements
    return res.line
  })
  return {
    bankGuess,
    lineCount: scrubbed.length,
    sampleText: scrubbed.join("\n"),
    maskedCount,
  }
}
