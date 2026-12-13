import type { PDFDocumentProxy } from "pdfjs-dist"

let pdfjsPromise: Promise<typeof import("pdfjs-dist")> | null = null

/**
 * pdf.js is ~600kB. Keep it out of the landing bundle and only pay for it when
 * a user actually drops a file.
 */
async function getPdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = (async () => {
      const pdfjs = await import("pdfjs-dist")
      const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url")
      pdfjs.GlobalWorkerOptions.workerSrc = worker.default
      return pdfjs
    })()
  }
  return pdfjsPromise
}

export class PasswordRequiredError extends Error {
  fileName: string
  wrongPassword: boolean
  constructor(fileName: string, wrongPassword = false) {
    super(
      wrongPassword
        ? `${fileName} could not be unlocked with that password.`
        : `${fileName} is password protected.`,
    )
    this.name = "PasswordRequiredError"
    this.fileName = fileName
    this.wrongPassword = wrongPassword
  }
}

interface TextItem {
  x: number
  y: number
  str: string
}

/**
 * Rebuilds visual lines out of a PDF's positioned glyph runs.
 * This is the part every naive Nigerian-statement parser gets wrong:
 * cells, wrapped narrations and page headers all arrive as loose fragments.
 */
function itemsToLines(items: TextItem[]): string[] {
  if (!items.length) return []
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x)
  const clusters: TextItem[][] = []
  let current: TextItem[] = []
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

export interface ExtractedPdf {
  fileName: string
  pages: string[][]
  /** flattened, page-ordered lines */
  lines: string[]
  encrypted: boolean
  pageCount: number
}

export async function extractPdf(
  file: File,
  password?: string,
): Promise<ExtractedPdf> {
  const buffer = await file.arrayBuffer()
  const pdfjs = await getPdfjs()
  const task = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    password,
    useSystemFonts: true,
  })

  let doc: PDFDocumentProxy
  try {
    doc = await task.promise
  } catch (error) {
    const name = (error as { name?: string }).name
    if (name === "PasswordException") {
      throw new PasswordRequiredError(file.name, Boolean(password))
    }
    throw error
  }

  const pages: string[][] = []
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    const content = await page.getTextContent()
    const items: TextItem[] = []
    for (const raw of content.items) {
      if (!("str" in raw)) continue
      const str = raw.str
      if (!str.trim()) continue
      const t = raw.transform
      items.push({ x: t[4], y: t[5], str })
    }
    pages.push(itemsToLines(items))
    page.cleanup()
  }

  const encrypted = Boolean(password)
  await doc.destroy()

  return {
    fileName: file.name,
    pages,
    lines: pages.flat(),
    encrypted,
    pageCount: pages.length,
  }
}
