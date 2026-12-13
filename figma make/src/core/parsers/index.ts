import { extractPdf, type ExtractedPdf } from "../pdf"
import type { Statement } from "../types"
import { isGtbank, parseGtbank } from "./gtbank"
import { isOpay, parseOpay } from "./opay"
import { isUba, parseUba, parseGeneric } from "./uba"

export interface ParseResult {
  statement: Statement
  pdf: ExtractedPdf
}

let seq = 0
function nextId(): string {
  seq += 1
  return `stmt-${Date.now().toString(36)}-${seq}`
}

export function detectBank(pdf: ExtractedPdf): string {
  if (isOpay(pdf.lines)) return "OPay"
  if (isGtbank(pdf.lines)) return "GTBank"
  if (isUba(pdf.lines)) return "UBA"
  return "Unknown"
}

export function parsePdf(pdf: ExtractedPdf): Statement {
  const id = nextId()
  const bank = detectBank(pdf)
  if (bank === "OPay") return parseOpay(pdf, id)
  if (bank === "GTBank") return parseGtbank(pdf, id)
  if (bank === "UBA") return parseUba(pdf, id)
  return parseGeneric(pdf, id)
}

export async function readStatement(
  file: File,
  password?: string,
): Promise<ParseResult> {
  const pdf = await extractPdf(file, password)
  return { statement: parsePdf(pdf), pdf }
}

export { PasswordRequiredError } from "../pdf"
