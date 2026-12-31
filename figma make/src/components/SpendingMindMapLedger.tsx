import { useCallback, useMemo, useRef, useState } from "react"
import type { Analysis, Kobo, Slice, Txn } from "../core/types"
import { fmtN, shortDate } from "../core/money"

export type MoneyMapLens = "category" | "hour" | "person"

interface MindNode {
  id: string
  label: string
  amount: Kobo
  pct: number
  count: number
  depth: 1 | 2 | 3
  color: string
  groupKey: string
  slice?: Slice
  children: MindNode[]
}

interface PositionedNode {
  node: MindNode
  x: number
  y: number
  w: number
  h: number
  parent?: PositionedNode
}

interface TankBand {
  key: string
  label: string
  amount: Kobo
  pct: number
  color: string
  y: number
  h: number
  anchorY: number
  isRemaining?: boolean
  slice?: Slice
}

interface Props {
  analysis: Analysis
  lens: MoneyMapLens
  onLensChange: (lens: MoneyMapLens) => void
  exact: boolean
  onSelectSlice: (slice: Slice) => void
}

const CAT_NODE_W = 228
const CAT_NODE_H = 66
const SLIP_NODE_W = 198
const SLIP_NODE_H = 50
const COL_GAP = 62
const ROW_GAP = 14

// Unified Money-Map Tank Anchor (left side inside the zoomable canvas)
const TANK_X_L = 44
const TANK_X_R = 176
const TANK_DX = 28
const TANK_DY = 20
const TANK_PIPE_X = TANK_X_R + TANK_DX

function moneyLabel(kobo: Kobo, pct: number, exact: boolean): string {
  if (!exact) return `${pct.toFixed(1)}%`
  const rounded = fmtN(kobo)
  return rounded.endsWith(".00") ? rounded.slice(0, -3) : rounded
}

/** Mini isometric cuboid tank rendered inside each Level-1 node. */
function MiniTankIcon({ pct, color }: { pct: number; color: string }) {
  const fillRatio = Math.max(0.08, Math.min(1, Math.sqrt(Math.max(0, pct) / 40)))
  const xL = 3
  const xR = 25
  const yTop = 10
  const tankH = 34
  const yBot = yTop + tankH
  const dx = 8
  const dy = 6
  const fillH = tankH * fillRatio
  const fillY = yBot - fillH

  return (
    <svg width="37" height="48" viewBox="0 0 37 48" className="mm-mini-tank" aria-hidden="true">
      <polygon
        points={`${xL + dx},${yTop - dy} ${xR + dx},${yTop - dy} ${xR + dx},${yBot - dy} ${xL + dx},${yBot - dy}`}
        fill="#EDE6D8"
        stroke="#BDB29C"
        strokeWidth="0.7"
      />
      <polygon
        points={`${xL},${yTop} ${xL + dx},${yTop - dy} ${xL + dx},${yBot - dy} ${xL},${yBot}`}
        fill="#E3DAC8"
        stroke="#BDB29C"
        strokeWidth="0.7"
      />
      <rect x={xL} y={fillY} width={xR - xL} height={fillH} fill={color} />
      <polygon
        points={`${xR},${fillY} ${xR + dx},${fillY - dy} ${xR + dx},${yBot - dy} ${xR},${yBot}`}
        fill={color}
        fillOpacity="0.8"
      />
      <polygon
        points={`${xL},${fillY} ${xL + dx},${fillY - dy} ${xR + dx},${fillY - dy} ${xR},${fillY}`}
        fill={color}
        fillOpacity="0.62"
      />
      <rect x={xL} y={yTop} width={xR - xL} height={tankH} fill="none" stroke="#14130F" strokeWidth="0.95" />
      <line x1={xL} y1={yTop} x2={xL + dx} y2={yTop - dy} stroke="#14130F" strokeWidth="0.8" />
      <line x1={xR} y1={yTop} x2={xR + dx} y2={yTop - dy} stroke="#14130F" strokeWidth="0.8" />
      <line x1={xL + dx} y1={yTop - dy} x2={xR + dx} y2={yTop - dy} stroke="#14130F" strokeWidth="0.8" />
      <line x1={xR + dx} y1={yTop - dy} x2={xR + dx} y2={yBot - dy} stroke="#14130F" strokeWidth="0.8" />
    </svg>
  )
}

function buildLeafTxns(txns: Txn[], fallback: string, color: string, groupKey: string, parentSlice: Slice, outflow: Kobo): MindNode[] {
  return [...txns]
    .sort((a, b) => b.debit - a.debit)
    .slice(0, 4)
    .map((t) => ({
      id: `txn:${t.id}`,
      label: `${shortDate(t.date)} · ${(t.description || fallback).slice(0, 20)}`,
      amount: t.debit,
      pct: outflow ? (t.debit / outflow) * 100 : 0,
      count: 1,
      depth: 3 as const,
      color,
      groupKey,
      slice: parentSlice,
      children: [],
    }))
}

function buildTreesForLens(analysis: Analysis, lens: MoneyMapLens): MindNode[] {
  const safePool = Math.max(1, analysis.pool)
  const sourceSlices: Slice[] =
    lens === "hour"
      ? analysis.timeBuckets
      : lens === "person"
        ? analysis.people.slice(0, 8)
        : analysis.categories.slice(0, 8)

  const nodes: MindNode[] = sourceSlices.map((slice) => {
    // Sub-group by counterparty (or category when already on the person lens)
    const bySub = new Map<string, Txn[]>()
    for (const txn of slice.txns) {
      const raw =
        lens === "person"
          ? `${shortDate(txn.date)} · ${txn.description || "Payment"}`
          : txn.person || txn.description || "General"
      const label = raw.replace(/\s+/g, " ").trim().slice(0, 26)
      const list = bySub.get(label) ?? []
      list.push(txn)
      bySub.set(label, list)
    }

    const subNodes: MindNode[] = Array.from(bySub.entries())
      .map(([subLabel, txns]) => {
        const total = txns.reduce((s, t) => s + t.debit, 0)
        const pct = analysis.outflow ? (total / analysis.outflow) * 100 : 0
        const subSlice: Slice = {
          key: `${slice.key}:${subLabel}`,
          label: `${slice.label} · ${subLabel}`,
          total,
          count: txns.length,
          pct,
          color: slice.color,
          txns,
        }
        return {
          id: `sub:${lens}:${slice.key}:${subLabel}`,
          label: subLabel,
          amount: total,
          pct,
          count: txns.length,
          depth: 2 as const,
          color: slice.color,
          groupKey: slice.key,
          slice: subSlice,
          children:
            lens === "person" || txns.length <= 1
              ? []
              : buildLeafTxns(txns, subLabel, slice.color, slice.key, subSlice, analysis.outflow),
        }
      })
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5)

    return {
      id: `top:${lens}:${slice.key}`,
      label: slice.label,
      amount: slice.total,
      pct: (slice.total / safePool) * 100,
      count: slice.count,
      depth: 1 as const,
      color: slice.color,
      groupKey: slice.key,
      slice,
      children: subNodes,
    }
  })

  if (analysis.remaining > 0) {
    nodes.push({
      id: `remaining:${lens}`,
      label: "Still yours",
      amount: analysis.remaining,
      pct: (analysis.remaining / safePool) * 100,
      count: analysis.residual.length,
      depth: 1 as const,
      color: "#1C6B43",
      groupKey: "remaining",
      children: analysis.residual.map((r, i) => ({
        id: `res:${lens}:${i}`,
        label: r.label.slice(0, 26),
        amount: r.amount,
        pct: (r.amount / safePool) * 100,
        count: 1,
        depth: 2 as const,
        color: "#1C6B43",
        groupKey: "remaining",
        children: [],
      })),
    })
  }

  return nodes
}

function layoutMoneyMap(topNodes: MindNode[], expanded: Set<string>) {
  const colX = [
    TANK_PIPE_X + 74,
    TANK_PIPE_X + 74 + CAT_NODE_W + COL_GAP,
    TANK_PIPE_X + 74 + CAT_NODE_W + COL_GAP + SLIP_NODE_W + COL_GAP,
  ]
  let leafY = 0
  const positioned: PositionedNode[] = []

  const place = (node: MindNode, depth: 1 | 2 | 3, parent?: PositionedNode): PositionedNode => {
    const x = colX[depth - 1]
    const w = depth === 1 ? CAT_NODE_W : SLIP_NODE_W
    const h = depth === 1 ? CAT_NODE_H : SLIP_NODE_H
    const isOpen = expanded.has(node.id)
    const kids = isOpen ? node.children : []

    if (kids.length === 0) {
      const y = 30 + leafY * (h + ROW_GAP)
      leafY += 1
      const pos: PositionedNode = { node, x, y, w, h, parent }
      positioned.push(pos)
      return pos
    }

    const self: PositionedNode = { node, x, y: 0, w, h, parent }
    const childPositions = kids.map((c) => place(c, Math.min(3, depth + 1) as 2 | 3, self))
    const firstCenter = childPositions[0].y + childPositions[0].h / 2
    const lastCenter =
      childPositions[childPositions.length - 1].y +
      childPositions[childPositions.length - 1].h / 2
    self.y = (firstCenter + lastCenter) / 2 - h / 2
    positioned.push(self)
    return self
  }

  for (const n of topNodes) place(n, 1)

  const height = Math.max(520, ...positioned.map((p) => p.y + p.h + 56))
  const width = Math.max(860, ...positioned.map((p) => p.x + p.w + 76))
  return { positioned, width, height }
}

function collectExpandableIds(nodes: MindNode[], out: string[] = []): string[] {
  for (const node of nodes) {
    if (node.children.length > 0) {
      out.push(node.id)
      collectExpandableIds(node.children, out)
    }
  }
  return out
}

export default function SpendingMindMapLedger({ analysis, lens, onLensChange, exact, onSelectSlice }: Props) {
  const topNodes = useMemo(() => buildTreesForLens(analysis, lens), [analysis, lens])
  const allExpandable = useMemo(() => collectExpandableIds(topNodes), [topNodes])

  const [expanded, setExpanded] = useState<Set<string>>(() => {
    const init = new Set<string>()
    if (topNodes[0]) init.add(topNodes[0].id)
    return init
  })
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const [zoom, setZoom] = useState(0.82)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [tiltEnabled, setTiltEnabled] = useState(true)
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 })
  const dragStart = useRef({ x: 0, y: 0, ox: 0, oy: 0 })

  const { positioned, width, height } = useMemo(
    () => layoutMoneyMap(topNodes, expanded),
    [topNodes, expanded],
  )

  const tankH = Math.min(360, Math.max(260, height - 130))
  const tankYTop = Math.round((height - tankH) / 2) + 8
  const tankYBot = tankYTop + tankH

  const tankBands = useMemo<TankBand[]>(() => {
    const safePool = Math.max(1, analysis.pool)
    const out: TankBand[] = []
    let cursorY = tankYTop
    const totalShown = topNodes.reduce((s, n) => s + Math.max(0, n.amount), 0) || safePool

    for (const node of topNodes) {
      const share = Math.max(0, node.amount) / totalShown
      const h = Math.max(12, share * tankH)
      out.push({
        key: node.groupKey,
        label: node.label,
        amount: node.amount,
        pct: node.pct,
        color: node.color,
        y: cursorY,
        h,
        anchorY: cursorY + h / 2 - TANK_DY * 0.5,
        isRemaining: node.groupKey === "remaining",
        slice: node.slice,
      })
      cursorY += h
    }
    return out
  }, [analysis.pool, tankH, tankYTop, topNodes])

  const bandByKey = useMemo(() => {
    const map = new Map<string, TankBand>()
    for (const b of tankBands) map.set(b.key, b)
    return map
  }, [tankBands])

  const toggleExpand = useCallback((id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const allExpanded = allExpandable.length > 0 && allExpandable.every((id) => expanded.has(id))
  const toggleAll = () => {
    setExpanded(allExpanded ? new Set() : new Set(allExpandable))
  }

  const resetView = () => {
    setZoom(0.82)
    setOffset({ x: 0, y: 0 })
    setTilt({ rx: 0, ry: 0 })
  }

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button") || (e.target as HTMLElement).closest(".mm-band-hit")) return
    setDragging(true)
    dragStart.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y }
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (tiltEnabled && !dragging) {
      const rect = e.currentTarget.getBoundingClientRect()
      const nx = (e.clientX - rect.left) / rect.width - 0.5
      const ny = (e.clientY - rect.top) / rect.height - 0.5
      setTilt({ rx: +(ny * -6).toFixed(2), ry: +(nx * 8).toFixed(2) })
    }
    if (!dragging) return
    setOffset({
      x: dragStart.current.ox + (e.clientX - dragStart.current.x),
      y: dragStart.current.oy + (e.clientY - dragStart.current.y),
    })
  }

  const onPointerLeave = () => {
    setDragging(false)
    setTilt({ rx: 0, ry: 0 })
  }

  const onWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!e.ctrlKey && !e.metaKey) return
    e.preventDefault()
    setZoom((z) => Math.max(0.45, Math.min(1.6, +(z - e.deltaY * 0.0012).toFixed(2))))
  }

  const activeBand = activeKey ? bandByKey.get(activeKey) ?? null : null
  const remainPct = analysis.pool > 0 ? Math.max(0, (analysis.remaining / analysis.pool) * 100) : 0

  return (
    <section className={`fl-mindmap-section ${fullscreen ? "is-fullscreen" : ""}`}>
      <div className="fl-mindmap-frame">
        <div className="fl-mindmap-bar">
          <div className="fl-mindmap-title">
            <p className="eyebrow">Money-Map</p>
            <div className="fl-lens-inline" role="tablist" aria-label="Money-Map lens">
              {(["category", "hour", "person"] as MoneyMapLens[]).map((item) => (
                <button
                  key={item}
                  type="button"
                  role="tab"
                  aria-selected={lens === item}
                  className={lens === item ? "active" : ""}
                  onClick={() => onLensChange(item)}
                >
                  By {item}
                </button>
              ))}
            </div>
            <span className="fl-mindmap-hint">
              {activeBand
                ? `${activeBand.label} · ${moneyLabel(activeBand.amount, activeBand.pct, exact)} (${activeBand.pct.toFixed(1)}% of pool)`
                : "Hover any tank or pipe to isolate · click for evidence"}
            </span>
          </div>
          <div className="fl-mindmap-actions">
            <button
              type="button"
              className={tiltEnabled ? "is-on" : ""}
              aria-pressed={tiltEnabled}
              onClick={() => {
                setTiltEnabled((t) => !t)
                setTilt({ rx: 0, ry: 0 })
              }}
            >
              3D {tiltEnabled ? "on" : "off"}
            </button>
            <button type="button" onClick={toggleAll}>
              {allExpanded ? "Collapse" : "Expand all"}
            </button>
            <button type="button" onClick={() => setFullscreen((f) => !f)}>
              {fullscreen ? "Exit full" : "Full screen"}
            </button>
          </div>
        </div>

        <div
          className={`fl-mindmap-canvas ${dragging ? "is-dragging" : ""}`}
          style={{ perspective: "1200px" }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={() => setDragging(false)}
          onPointerLeave={onPointerLeave}
          onWheel={onWheel}
        >
          <div
            className="fl-mindmap-stage"
            style={{
              width,
              height,
              transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom}) rotateX(${tiltEnabled ? tilt.rx : 0}deg) rotateY(${tiltEnabled ? tilt.ry : 0}deg)`,
              transformOrigin: "center center",
              transformStyle: "preserve-3d",
              transition: dragging ? "none" : "transform 160ms ease-out",
            }}
          >
            <svg width={width} height={height} className="fl-mindmap-links" style={{ pointerEvents: "auto" }} aria-label="Money-Map pool tank and pipes">
              <text
                x={TANK_X_L}
                y={tankYTop - TANK_DY - 26}
                fontSize="9.5"
                fontWeight="600"
                letterSpacing="1.2"
                fontFamily="Inter, sans-serif"
                fill="#8A8273"
              >
                TOTAL MONEY POOL
              </text>
              <text
                x={TANK_X_L}
                y={tankYTop - TANK_DY - 9}
                fontSize="16"
                fontWeight="500"
                fontFamily="IBM Plex Mono, monospace"
                fill="#14130F"
              >
                {moneyLabel(analysis.pool, 100, exact)}
              </text>

              <polygon
                points={`${TANK_X_L + TANK_DX},${tankYTop - TANK_DY} ${TANK_X_R + TANK_DX},${tankYTop - TANK_DY} ${TANK_X_R + TANK_DX},${tankYBot - TANK_DY} ${TANK_X_L + TANK_DX},${tankYBot - TANK_DY}`}
                fill="#EDE6D8"
                stroke="#BDB29C"
                strokeWidth="1"
              />
              <polygon
                points={`${TANK_X_L},${tankYTop} ${TANK_X_L + TANK_DX},${tankYTop - TANK_DY} ${TANK_X_L + TANK_DX},${tankYBot - TANK_DY} ${TANK_X_L},${tankYBot}`}
                fill="#E3DAC8"
                stroke="#BDB29C"
                strokeWidth="1"
              />
              <polygon
                points={`${TANK_X_L},${tankYBot} ${TANK_X_L + TANK_DX},${tankYBot - TANK_DY} ${TANK_X_R + TANK_DX},${tankYBot - TANK_DY} ${TANK_X_R},${tankYBot}`}
                fill="#D9CFBC"
              />

              {tankBands.map((band) => {
                const isActive = activeKey === band.key
                const dimmed = activeKey !== null && !isActive
                return (
                  <g
                    key={band.key}
                    className="mm-band-hit"
                    onMouseEnter={() => setActiveKey(band.key)}
                    onMouseLeave={() => setActiveKey(null)}
                    onClick={() => {
                      if (band.slice) onSelectSlice(band.slice)
                    }}
                    style={{
                      opacity: dimmed ? 0.25 : 1,
                      transition: "opacity 150ms ease",
                      cursor: band.slice ? "pointer" : "default",
                    }}
                  >
                    <rect
                      x={TANK_X_L}
                      y={band.y}
                      width={TANK_X_R - TANK_X_L}
                      height={band.h}
                      fill={band.color}
                      stroke="#F6F1E7"
                      strokeWidth="0.8"
                    />
                    <polygon
                      points={`${TANK_X_R},${band.y} ${TANK_X_R + TANK_DX},${band.y - TANK_DY} ${TANK_X_R + TANK_DX},${band.y + band.h - TANK_DY} ${TANK_X_R},${band.y + band.h}`}
                      fill={band.color}
                      fillOpacity="0.82"
                      stroke="#F6F1E7"
                      strokeWidth="0.6"
                    />
                    {band.y <= tankYTop + 1 && (
                      <polygon
                        points={`${TANK_X_L},${band.y} ${TANK_X_L + TANK_DX},${band.y - TANK_DY} ${TANK_X_R + TANK_DX},${band.y - TANK_DY} ${TANK_X_R},${band.y}`}
                        fill={band.color}
                        fillOpacity="0.7"
                      />
                    )}
                    <circle
                      cx={TANK_PIPE_X}
                      cy={band.anchorY}
                      r={isActive ? 4.5 : 3}
                      fill={band.color}
                      stroke="#F6F1E7"
                      strokeWidth="1.2"
                    />
                  </g>
                )
              })}

              <rect
                x={TANK_X_L}
                y={tankYTop}
                width={TANK_X_R - TANK_X_L}
                height={tankH}
                fill="none"
                stroke="#14130F"
                strokeWidth="1.3"
                style={{ pointerEvents: "none" }}
              />
              <line x1={TANK_X_L} y1={tankYTop} x2={TANK_X_L + TANK_DX} y2={tankYTop - TANK_DY} stroke="#14130F" strokeWidth="1.1" />
              <line x1={TANK_X_R} y1={tankYTop} x2={TANK_X_R + TANK_DX} y2={tankYTop - TANK_DY} stroke="#14130F" strokeWidth="1.1" />
              <line x1={TANK_X_L + TANK_DX} y1={tankYTop - TANK_DY} x2={TANK_X_R + TANK_DX} y2={tankYTop - TANK_DY} stroke="#14130F" strokeWidth="1.1" />
              <line x1={TANK_X_R + TANK_DX} y1={tankYTop - TANK_DY} x2={TANK_X_R + TANK_DX} y2={tankYBot - TANK_DY} stroke="#14130F" strokeWidth="1.1" />

              {[0, 25, 50, 75, 100].map((mark) => {
                const gy = tankYBot - (mark / 100) * tankH
                return (
                  <g key={mark} style={{ pointerEvents: "none" }}>
                    <line x1={TANK_X_L - 6} y1={gy} x2={TANK_X_L} y2={gy} stroke="#8A8273" strokeWidth="1" />
                    <text
                      x={TANK_X_L - 9}
                      y={gy + 3}
                      textAnchor="end"
                      fontSize="8.5"
                      fontFamily="IBM Plex Mono, monospace"
                      fill="#8A8273"
                    >
                      {mark}%
                    </text>
                  </g>
                )
              })}

              <text
                x={TANK_X_L}
                y={tankYBot + 18}
                fontSize="10"
                fontWeight="500"
                fontFamily="IBM Plex Mono, monospace"
                fill="#1C6B43"
              >
                {remainPct.toFixed(1)}% still yours
              </text>

              {positioned
                .filter((p) => !p.parent)
                .map((pos) => {
                  const band = bandByKey.get(pos.node.groupKey)
                  if (!band) return null
                  const x1 = TANK_PIPE_X
                  const y1 = band.anchorY
                  const x2 = pos.x
                  const y2 = pos.y + pos.h / 2
                  const mx = (x1 + x2) / 2
                  const active = activeKey === pos.node.groupKey
                  const dimmed = activeKey !== null && !active
                  const sw = Math.max(1.5, Math.min(5, (pos.node.pct / 35) * 4))
                  return (
                    <path
                      key={`tank->${pos.node.id}`}
                      d={`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`}
                      fill="none"
                      stroke={active ? pos.node.color : dimmed ? "#D9CFBC" : pos.node.color}
                      strokeOpacity={active ? 1 : dimmed ? 0.5 : 0.72}
                      strokeWidth={active ? sw + 1.2 : sw}
                      style={{ pointerEvents: "none" }}
                    />
                  )
                })}

              {positioned
                .filter((p) => p.parent)
                .map((pos) => {
                  const parent = pos.parent!
                  const x1 = parent.x + parent.w
                  const y1 = parent.y + parent.h / 2
                  const x2 = pos.x
                  const y2 = pos.y + pos.h / 2
                  const mx = (x1 + x2) / 2
                  const active = activeKey === pos.node.groupKey
                  const dimmed = activeKey !== null && !active
                  const sw = Math.max(1.2, Math.min(3.4, (pos.node.pct / 30) * 2.8))
                  return (
                    <path
                      key={`${parent.node.id}->${pos.node.id}`}
                      d={`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`}
                      fill="none"
                      stroke={active ? pos.node.color : dimmed ? "#D9CFBC" : pos.node.color}
                      strokeOpacity={active ? 1 : dimmed ? 0.5 : 0.65}
                      strokeWidth={active ? sw + 0.9 : sw}
                      style={{ pointerEvents: "none" }}
                    />
                  )
                })}
            </svg>

            {positioned.map((pos) => {
              const { node } = pos
              const hasKids = node.children.length > 0
              const isOpen = expanded.has(node.id)
              const isActive = activeKey === node.groupKey
              const dimmed = activeKey !== null && !isActive
              const isTankNode = node.depth === 1

              return (
                <div
                  key={node.id}
                  className={`fl-node depth-${node.depth} ${isTankNode ? "is-tank-node" : ""} ${isActive ? "is-active" : ""} ${dimmed ? "is-dimmed" : ""}`}
                  style={{
                    left: pos.x,
                    top: pos.y,
                    width: pos.w,
                    height: pos.h,
                    borderLeftColor: isTankNode ? undefined : node.color,
                    transform: isActive && tiltEnabled ? "translateZ(18px)" : "translateZ(0px)",
                  }}
                  onMouseEnter={() => setActiveKey(node.groupKey)}
                  onMouseLeave={() => setActiveKey(null)}
                >
                  <button
                    type="button"
                    className={`fl-node-body ${isTankNode ? "is-tank-body" : ""}`}
                    onClick={() => {
                      setActiveKey(node.groupKey)
                      if (node.slice) onSelectSlice(node.slice)
                      else if (hasKids) toggleExpand(node.id)
                    }}
                  >
                    {isTankNode && <MiniTankIcon pct={node.pct} color={node.color} />}
                    <span className="fl-node-text">
                      <span className="fl-node-label">{node.label}</span>
                      <span className="fl-node-meta">
                        <strong>{moneyLabel(node.amount, node.pct, exact)}</strong>
                        <span>· {node.pct.toFixed(0)}%</span>
                      </span>
                    </span>
                  </button>

                  {hasKids && (
                    <button
                      type="button"
                      className="fl-node-chevron"
                      aria-label={isOpen ? `Collapse ${node.label}` : `Expand ${node.label}`}
                      onClick={(e) => {
                        e.stopPropagation()
                        toggleExpand(node.id)
                      }}
                    >
                      {isOpen ? "‹" : "›"}
                    </button>
                  )}
                </div>
              )
            })}
          </div>

          <div className="fl-mindmap-zoom">
            <button type="button" onClick={() => setZoom((z) => Math.max(0.45, +(z - 0.1).toFixed(2)))} aria-label="Zoom out">
              −
            </button>
            <span>{Math.round(zoom * 100)}%</span>
            <button type="button" onClick={() => setZoom((z) => Math.min(1.6, +(z + 0.1).toFixed(2)))} aria-label="Zoom in">
              +
            </button>
            <button type="button" onClick={resetView} aria-label="Reset view">
              Reset
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
