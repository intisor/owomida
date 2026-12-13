import fs from "node:fs"
import { parseGtbank } from "./src/core/parsers/gtbank"
import { parseOpay } from "./src/core/parsers/opay"
import { analyze } from "./src/core/analyze"
import { toMonthView } from "./src/core/monthView"
import type { ExtractedPdf } from "./src/core/pdf"
import type { Statement } from "./src/core/types"

interface Item {
  x: number
  y: number
  str: string
}

function itemsToLines(items: Item[]): string[] {
  if (!items.length) return []
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x)
  const clusters: Item[][] = []
  let current: Item[] = []
  let anchor = sorted[0].y
  for (const item of sorted) {
    if (!current.length || Math.abs(item.y - anchor) <= 2.6) {
      current.push(item)
      if (current.length === 1) anchor = item.y
    } else {
      clusters.push(current)
      current = [item]
      anchor = item.y
    }
  }
  if (current.length) clusters.push(current)
  return clusters.map((cluster) => {
    const row = [...cluster].sort((a, b) => a.x - b.x)
    let line = ""
    for (const piece of row) {
      const str = piece.str
      if (!str) continue
      if (line && !/\s$/.test(line) && !/^\s/.test(str)) line += " "
      line += str
    }
    return line.replace(/\s+/g, " ").trim()
  })
}

async function extract(file: string, password?: string): Promise<ExtractedPdf> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs")
  const data = new Uint8Array(fs.readFileSync(file))
  const doc = await pdfjs.getDocument({ data, password, useSystemFonts: true }).promise
  const pages: string[][] = []
  for (let index = 1; index <= doc.numPages; index += 1) {
    const page = await doc.getPage(index)
    const content = await page.getTextContent()
    const items: Item[] = []
    for (const raw of content.items as Array<{ str?: string; transform?: number[] }>) {
      const str = raw.str
      if (!str || !str.trim() || !raw.transform) continue
      items.push({ x: raw.transform[4], y: raw.transform[5], str })
    }
    pages.push(itemsToLines(items))
    page.cleanup()
  }
  await doc.destroy()
  return {
    fileName: file.split(/[\\/]/).pop() ?? file,
    pages,
    lines: pages.flat(),
    encrypted: Boolean(password),
    pageCount: pages.length,
  }
}

const downloads = process.env.STATEMENT_DIR ?? "C:/Users/HomePC/Downloads/"
const cases: { label: string; file: string; password?: string }[] = [
  {
    label: "OPay",
    file:
      process.env.OPAY_PDF ??
      downloads + "INTISOR MAWUPEGO ABDULAWWAL_7036379115_20261210115438.pdf",
  },
  {
    label: "GTBank",
    file:
      process.env.GTB_PDF ??
      downloads +
        "AC_ABDULAWWAL INTISOR MAWUPEGO_NOVEMBER, 2026_226R039326661_FullStmt.pdf",
    password: process.env.GTB_PDF_PASSWORD,
  },
]

async function main() {
  const statements = []
  for (const item of cases) {
    try {
      if (!fs.existsSync(item.file)) {
        console.log(`MISSING ${item.label}: ${item.file}`)
        continue
      }
      const pdf = await extract(item.file, item.password)
      const statement =
        item.label === "GTBank" ? parseGtbank(pdf, "verify-gtb") : parseOpay(pdf, "verify-opay")
      statements.push(statement as Statement)
      console.log(
        `\n${item.label} -> bank=${statement.bank} pages=${pdf.pageCount} rows=${statement.transactions.length} opening=${statement.opening} closing=${statement.closing} warnings=${statement.warnings.length}`,
      )
      const internal = statement.transactions.filter((txn) => txn.internal)
      const real = statement.transactions.filter((txn) => !txn.internal)
      console.log(
        `  internal mirrors=${internal.length} real rows=${real.length} real debit=${real.reduce((s, t) => s + t.debit, 0)} real credit=${real.reduce((s, t) => s + t.credit, 0)}`,
      )
      for (const txn of real.slice(0, 5)) {
        console.log(
          `  ${txn.date} ${txn.time} debit=${txn.debit} credit=${txn.credit} person=${txn.person ?? "-"} :: ${txn.description.slice(0, 80)}`,
        )
      }
      for (const warning of statement.warnings.slice(0, 4)) console.log(`  ! ${warning}`)
    } catch (error) {
      console.log(`\n${item.label} FAILED: ${(error as Error).message}`)
    }
  }

  if (statements.length) {
    const analysis = analyze(statements)
    const view = toMonthView(analysis)
    console.log("\n--- combined ---")
    console.log(
      `pool=${view.totals.pool.text} outflow=${view.totals.outflow.text} remaining=${view.totals.remaining.text} (${view.totals.remainingShare}%)`,
    )
    console.log(`period=${view.meta.period} title=${view.meta.title}`)
    console.log(`categories=${view.categories.length} people=${view.people.length}+${view.peopleTail.count}`)
    for (const category of view.categories.slice(0, 6)) {
      console.log(`  ${category.label.padEnd(22)} ${category.text.padStart(14)}  ${category.share}%`)
    }
    const sum = view.categories.reduce((total, category) => total + category.kobo, 0)
    console.log(`category sum ${sum} vs outflow ${analysis.outflow} (${sum === analysis.outflow ? "exact" : "MISMATCH"})`)
    console.log(`self-transfer pairs=${analysis.selfTransfer.count} total=${analysis.selfTransfer.total}`)
    console.log(`checks:`)
    for (const check of analysis.checks) console.log(`  ${check.ok ? "ok" : "FAIL"} ${check.label}: ${check.detail}`)
  }
}

void main()
