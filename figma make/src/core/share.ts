import type { Analysis } from "./types"
import { fmtN, fmtN0, fmtPct, shortDate } from "./money"

const W = 1080
const H = 1920

const PAPER = "#F6F1E7"
const PAPER_2 = "#EDE6D8"
const PAPER_3 = "#E3DAC8"
const INK = "#14130F"
const INK_60 = "#5A554A"
const INK_40 = "#8A8273"
const RULE = "#D9CFBC"
const LEDGER = "#1C6B43"
const BRICK = "#B4341F"

function rule(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  color = RULE,
  height = 1,
) {
  ctx.fillStyle = color
  ctx.fillRect(x, y, w, height)
}

function bar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
) {
  ctx.fillStyle = color
  ctx.fillRect(x, y, w, h)
}

export function renderShareCard(
  analysis: Analysis,
  privacy: boolean,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas")
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext("2d")!

  ctx.fillStyle = PAPER
  ctx.fillRect(0, 0, W, H)

  const pad = 84
  const inner = W - pad * 2

  // ---- header -----------------------------------------------------------
  ctx.fillStyle = INK
  ctx.font = "600 42px Fraunces, Georgia, serif"
  ctx.fillText("Owomida", pad, 126)

  ctx.fillStyle = LEDGER
  ctx.font = "600 16px 'IBM Plex Mono', ui-monospace, monospace"
  ctx.letterSpacing = "5px"
  ctx.fillText("VISUAL MONEY AUTOPSY", pad, 158)
  ctx.letterSpacing = "0px"

  const start = analysis.statements.find((s) => s.periodStart)?.periodStart
  const end = analysis.statements.find((s) => s.periodEnd)?.periodEnd
  if (start && end) {
    ctx.textAlign = "right"
    ctx.fillStyle = INK_40
    ctx.font = "500 19px 'IBM Plex Mono', ui-monospace, monospace"
    ctx.fillText(`${shortDate(start)} — ${shortDate(end)}`, W - pad, 126)
    ctx.textAlign = "left"
  }

  rule(ctx, pad, 186, inner)

  // ---- headline ---------------------------------------------------------
  ctx.fillStyle = INK_40
  ctx.font = "500 16px 'IBM Plex Mono', ui-monospace, monospace"
  ctx.letterSpacing = "3px"
  ctx.fillText("MONEY THAT LEFT YOUR ACCOUNTS", pad, 258)
  ctx.letterSpacing = "0px"

  ctx.fillStyle = INK
  ctx.font = "600 104px Fraunces, Georgia, serif"
  ctx.fillText(privacy ? fmtPct(100) : fmtN(analysis.outflow), pad, 372)

  ctx.fillStyle = INK_60
  ctx.font = "400 22px Inter, system-ui, sans-serif"
  ctx.fillText(
    `${analysis.outflows.length} transactions · ${analysis.statements
      .map((s) => s.bank)
      .join(" + ")}`,
    pad,
    416,
  )

  // ---- three totals -----------------------------------------------------
  const cells = [
    { label: "CAME IN", value: privacy ? "—" : fmtN0(analysis.pool), color: INK },
    { label: "LEFT", value: privacy ? "—" : fmtN0(analysis.outflow), color: BRICK },
    { label: "STILL YOURS", value: privacy ? "—" : fmtN0(analysis.remaining), color: LEDGER },
  ]
  const cellW = (inner - 24) / 3
  cells.forEach((cell, index) => {
    const x = pad + index * (cellW + 12)
    bar(ctx, x, 470, cellW, 128, PAPER_2)
    ctx.strokeStyle = RULE
    ctx.lineWidth = 1
    ctx.strokeRect(x + 0.5, 470.5, cellW - 1, 127)

    ctx.fillStyle = INK_40
    ctx.font = "500 13px 'IBM Plex Mono', ui-monospace, monospace"
    ctx.letterSpacing = "1.5px"
    ctx.fillText(cell.label, x + 22, 512)
    ctx.letterSpacing = "0px"

    ctx.fillStyle = cell.color
    ctx.font = "500 32px 'IBM Plex Mono', ui-monospace, monospace"
    ctx.fillText(cell.value, x + 22, 566)
  })

  // ---- categories -------------------------------------------------------
  let y = 690
  ctx.fillStyle = INK_40
  ctx.font = "500 14px 'IBM Plex Mono', ui-monospace, monospace"
  ctx.letterSpacing = "3px"
  ctx.fillText("WHERE IT WENT", pad, y)
  ctx.letterSpacing = "0px"
  y += 40

  for (const slice of analysis.categories.slice(0, 6)) {
    ctx.fillStyle = INK
    ctx.font = "500 26px Inter, system-ui, sans-serif"
    ctx.fillText(slice.label, pad, y + 26)

    ctx.textAlign = "right"
    ctx.fillStyle = INK_60
    ctx.font = "500 24px 'IBM Plex Mono', ui-monospace, monospace"
    ctx.fillText(privacy ? fmtPct(slice.pct) : fmtN0(slice.total), W - pad, y + 26)
    ctx.textAlign = "left"

    bar(ctx, pad, y + 44, inner, 8, PAPER_3)
    bar(ctx, pad, y + 44, Math.max(4, (inner * slice.pct) / 100), 8, slice.color)

    y += 96
  }

  // ---- behavioural notes ------------------------------------------------
  y = Math.max(y + 24, 1440)
  rule(ctx, pad, y, inner)
  y += 40

  const notes = [
    {
      label: "Tiny purchases",
      value: String(analysis.micro.count),
      note: `under ₦5,000 — ${fmtPct(analysis.micro.pct, 0)} of spend`,
      color: LEDGER,
    },
    {
      label: "Late-night spend",
      value: privacy ? "—" : fmtN0(analysis.lateNight.total),
      note: `${analysis.lateNight.count} transactions after 9pm`,
      color: BRICK,
    },
    {
      label: "Bank charges",
      value: privacy ? "—" : fmtN0(analysis.charges),
      note: "stamp duty, SMS, transfer fees",
      color: INK,
    },
  ]
  notes.forEach((note, index) => {
    const top = y + index * 96
    ctx.fillStyle = note.color
    ctx.font = "500 34px 'IBM Plex Mono', ui-monospace, monospace"
    ctx.fillText(note.value, pad, top + 34)

    ctx.fillStyle = INK
    ctx.font = "500 20px Inter, system-ui, sans-serif"
    ctx.fillText(note.label, pad + 296, top + 18)

    ctx.fillStyle = INK_40
    ctx.font = "400 17px Inter, system-ui, sans-serif"
    ctx.fillText(note.note, pad + 296, top + 45)
  })

  // ---- footer -----------------------------------------------------------
  rule(ctx, pad, H - 180, inner)
  ctx.fillStyle = INK_60
  ctx.font = "500 20px Inter, system-ui, sans-serif"
  ctx.fillText("Your statement never left this device.", pad, H - 120)

  ctx.fillStyle = INK_40
  ctx.font = "400 17px 'IBM Plex Mono', ui-monospace, monospace"
  ctx.fillText("owomida.app", pad, H - 78)

  return canvas
}

export function downloadShareCard(analysis: Analysis, privacy: boolean) {
  const canvas = renderShareCard(analysis, privacy)
  const url = canvas.toDataURL("image/png")
  const link = document.createElement("a")
  const end = analysis.statements.find((s) => s.periodEnd)?.periodEnd ?? "statement"
  link.download = `owomida-${end}.png`
  link.href = url
  link.click()
}
