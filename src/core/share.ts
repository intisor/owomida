import type { Analysis } from "./types"
import { fmtN, fmtN0, fmtPct, shortDate } from "./money"

const W = 1080
const H = 1920

function glow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, "rgba(0,0,0,0)")
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

export function renderShareCard(
  analysis: Analysis,
  privacy: boolean,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas")
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext("2d")!

  ctx.fillStyle = "#070a10"
  ctx.fillRect(0, 0, W, H)
  glow(ctx, 180, 120, 700, "rgba(125,211,252,0.20)")
  glow(ctx, 940, 480, 620, "rgba(251,113,133,0.16)")
  glow(ctx, 540, 1700, 780, "rgba(74,222,128,0.14)")

  const pad = 84

  // ---- header -----------------------------------------------------------
  ctx.fillStyle = "#ffffff"
  ctx.font = "700 34px system-ui, 'Segoe UI', sans-serif"
  ctx.fillText("INTIMONIE", pad, 128)

  ctx.fillStyle = "rgba(255,255,255,0.42)"
  ctx.font = "600 20px system-ui, 'Segoe UI', sans-serif"
  ctx.letterSpacing = "6px"
  ctx.fillText("VISUAL MONEY AUTOPSY", pad, 170)
  ctx.letterSpacing = "0px"

  const start = analysis.statements.find((s) => s.periodStart)?.periodStart
  const end = analysis.statements.find((s) => s.periodEnd)?.periodEnd
  if (start && end) {
    ctx.textAlign = "right"
    ctx.fillStyle = "rgba(255,255,255,0.55)"
    ctx.font = "500 22px system-ui, 'Segoe UI', sans-serif"
    ctx.fillText(`${shortDate(start)} — ${shortDate(end)}`, W - pad, 128)
    ctx.textAlign = "left"
  }

  // ---- headline ---------------------------------------------------------
  ctx.fillStyle = "rgba(255,255,255,0.55)"
  ctx.font = "600 24px system-ui, 'Segoe UI', sans-serif"
  ctx.fillText("MONEY THAT LEFT YOUR ACCOUNTS", pad, 300)

  ctx.fillStyle = "#ffffff"
  ctx.font = "700 108px system-ui, 'Segoe UI', sans-serif"
  ctx.fillText(privacy ? fmtPct(100) : fmtN(analysis.outflow), pad, 410)

  ctx.fillStyle = "rgba(255,255,255,0.45)"
  ctx.font = "500 26px system-ui, 'Segoe UI', sans-serif"
  ctx.fillText(
    `${analysis.outflows.length} transactions · ${analysis.statements.map((s) => s.bank).join(" + ")}`,
    pad,
    458,
  )

  // three stat pills
  const pills = [
    { label: "Came in", value: privacy ? "—" : fmtN0(analysis.pool), color: "#7dd3fc" },
    { label: "Left", value: privacy ? "—" : fmtN0(analysis.outflow), color: "#fb7185" },
    { label: "Still yours", value: privacy ? "—" : fmtN0(analysis.remaining), color: "#4ade80" },
  ]
  const pw = (W - pad * 2 - 36) / 3
  pills.forEach((pill, i) => {
    const x = pad + i * (pw + 18)
    roundRect(ctx, x, 520, pw, 132, 28)
    ctx.fillStyle = "rgba(255,255,255,0.045)"
    ctx.fill()
    ctx.strokeStyle = "rgba(255,255,255,0.08)"
    ctx.lineWidth = 2
    ctx.stroke()

    ctx.fillStyle = "rgba(255,255,255,0.45)"
    ctx.font = "600 19px system-ui, 'Segoe UI', sans-serif"
    ctx.fillText(pill.label.toUpperCase(), x + 26, 566)

    ctx.fillStyle = pill.color
    ctx.font = "700 40px system-ui, 'Segoe UI', sans-serif"
    ctx.fillText(pill.value, x + 26, 620)
  })

  // ---- category bars ----------------------------------------------------
  let y = 760
  ctx.fillStyle = "rgba(255,255,255,0.4)"
  ctx.font = "600 20px system-ui, 'Segoe UI', sans-serif"
  ctx.letterSpacing = "4px"
  ctx.fillText("WHERE IT WENT", pad, y)
  ctx.letterSpacing = "0px"
  y += 46

  const top = analysis.categories.slice(0, 6)
  for (const slice of top) {
    ctx.fillStyle = "#e8eef7"
    ctx.font = "600 30px system-ui, 'Segoe UI', sans-serif"
    ctx.fillText(slice.label, pad, y + 32)

    ctx.textAlign = "right"
    ctx.fillStyle = "rgba(255,255,255,0.75)"
    ctx.font = "600 28px ui-monospace, Menlo, monospace"
    ctx.fillText(privacy ? fmtPct(slice.pct) : fmtN0(slice.total), W - pad, y + 32)
    ctx.textAlign = "left"

    roundRect(ctx, pad, y + 52, W - pad * 2, 10, 5)
    ctx.fillStyle = "rgba(255,255,255,0.07)"
    ctx.fill()

    roundRect(
      ctx,
      pad,
      y + 52,
      Math.max(10, ((W - pad * 2) * slice.pct) / 100),
      10,
      5,
    )
    ctx.fillStyle = slice.color
    ctx.fill()

    y += 112
  }

  // ---- behavioural stats ------------------------------------------------
  y = Math.max(y + 20, 1480)
  const stats = [
    {
      label: "Tiny purchases",
      value: `${analysis.micro.count}`,
      note: `under ₦5,000 — ${fmtPct(analysis.micro.pct, 0)} of spend`,
      color: "#fbbf24",
    },
    {
      label: "Late-night spend",
      value: privacy ? "—" : fmtN0(analysis.lateNight.total),
      note: `${analysis.lateNight.count} transactions after 9pm`,
      color: "#fb7185",
    },
    {
      label: "Bank charges",
      value: privacy ? "—" : fmtN0(analysis.charges),
      note: "stamp duty, SMS, transfer fees",
      color: "#8b93a7",
    },
  ]
  stats.forEach((stat, i) => {
    const yy = y + i * 96
    ctx.fillStyle = stat.color
    ctx.font = "700 40px system-ui, 'Segoe UI', sans-serif"
    ctx.fillText(stat.value, pad, yy + 34)

    ctx.fillStyle = "rgba(255,255,255,0.8)"
    ctx.font = "600 24px system-ui, 'Segoe UI', sans-serif"
    ctx.fillText(stat.label, pad + 300, yy + 16)

    ctx.fillStyle = "rgba(255,255,255,0.38)"
    ctx.font = "400 21px system-ui, 'Segoe UI', sans-serif"
    ctx.fillText(stat.note, pad + 300, yy + 46)
  })

  // ---- footer -----------------------------------------------------------
  ctx.fillStyle = "rgba(255,255,255,0.09)"
  ctx.fillRect(pad, H - 190, W - pad * 2, 2)

  ctx.fillStyle = "rgba(255,255,255,0.55)"
  ctx.font = "600 26px system-ui, 'Segoe UI', sans-serif"
  ctx.fillText("Your statement never left your phone.", pad, H - 128)

  ctx.fillStyle = "rgba(255,255,255,0.3)"
  ctx.font = "500 22px system-ui, 'Segoe UI', sans-serif"
  ctx.fillText("owomida.app", pad, H - 84)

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
