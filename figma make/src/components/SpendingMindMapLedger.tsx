import { useCallback, useMemo, useRef, useState } from "react"
import type { Analysis, Kobo, Slice, Txn } from "../core/types"
import { fmtN, shortDate } from "../core/money"

interface MindNode {
  id: string
  label: string
  amount: Kobo
  pct: number
  count: number
  depth: 1 | 2 | 3
  color: string
  categoryKey: string
  slice?: Slice
  children: MindNode[]
}

interface PositionedNode {
  node: MindNode
  x: number
  y: number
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
  exact: boolean
  onSelectSlice: (slice: Slice) => void
}

const NODE_W = 204
const NODE_H = 52
const COL_GAP = 62
const ROW_GAP = 14

// Unified Money-Map Tank Anchor (left side inside the zoomable canvas)
const TANK_X_L = 44
const TANK_X_R = 176
const TANK_DX = 28
const TANK_DY = 20
const TANK_PIPE_X = TANK_X_R + TANK_DX // right rear corner where outflow pipes attach

function moneyLabel(kobo: Kobo, pct: number, exact: boolean): string {
  if (!exact) return `${pct.toFixed(1)}%`
  const rounded = fmtN(kobo)
  return rounded.endsWith(".00") ? rounded.slice(0, -3) : rounded
}

function buildCategoryTrees(analysis: Analysis): MindNode[] {
  const safePool = Math.max(1, analysis.pool)
  const nodes: MindNode[] = analysis.categories.slice(0, 8).map((cat) => {
    const byMerchant = new Map<string, Txn[]>()
    for (const txn of cat.txns) {
      const label = (txn.person || txn.description || "General")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 26)
      const list = byMerchant.get(label) ?? []
      list.push(txn)
      byMerchant.set(label, list)
    }

    const merchantNodes: MindNode[] = Array.from(byMerchant.entries())
      .map(([merchant, txns]) => {
        const total = txns.reduce((s, t) => s + t.debit, 0)
        const pct = analysis.outflow ? (total / analysis.outflow) * 100 : 0
        const merchantSlice: Slice = {
          key: `${cat.key}:${merchant}`,
          label: `${cat.label} · ${merchant}`,
          total,
          count: txns.length,
          pct,
          color: cat.color,
          txns,
        }
        const leafTxns: MindNode[] = [...txns]
          .sort((a, b) => b.debit - a.debit)
          .slice(0, 4)
          .map((t) => ({
            id: `txn:${t.id}`,
            label: `${shortDate(t.date)} · ${(t.description || merchant).slice(0, 20)}`,
            amount: t.debit,
            pct: analysis.outflow ? (t.debit / analysis.outflow) * 100 : 0,
            count: 1,
            depth: 3 as const,
            color: cat.color,
            categoryKey: cat.key,
            slice: merchantSlice,
            children: [],
          }))

        return {
          id: `m:${cat.key}:${merchant}`,
          label: merchant,
          amount: total,
          pct,
          count: txns.length,
          depth: 2 as const,
          color: cat.color,
          categoryKey: cat.key,
          slice: merchantSlice,
          children: leafTxns,
        }
      })
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5)

    return {
      id: `cat:${cat.key}`,
      label: cat.label,
      amount: cat.total,
      pct: (cat.total / safePool) * 100,
      count: cat.count,
      depth: 1 as const,
      color: cat.color,
      categoryKey: cat.key,
      slice: cat,
      children: merchantNodes,
    }
  })

  if (analysis.remaining > 0) {
    nodes.push({
      id: "remaining",
      label: "Still yours",
      amount: analysis.remaining,
      pct: (analysis.remaining / safePool) * 100,
      count: analysis.residual.length,
      depth: 1 as const,
      color: "#1C6B43",
      categoryKey: "remaining",
      children: analysis.residual.map((r, i) => ({
        id: `res:${i}`,
        label: r.label.slice(0, 26),
        amount: r.amount,
        pct: (r.amount / safePool) * 100,
        count: 1,
        depth: 2 as const,
        color: "#1C6B43",
        categoryKey: "remaining",
        children: [],
      })),
    })
  }

  return nodes
}

function layoutMoneyMap(topNodes: MindNode[], expanded: Set<string>) {
  const startX = TANK_PIPE_X + 74
  let leafY = 0
  const positioned: PositionedNode[] = []

  const place = (node: MindNode, depth: number, parent?: PositionedNode): PositionedNode => {
    const x = startX + (depth - 1) * (NODE_W + COL_GAP)
    const isOpen = expanded.has(node.id)
    const kids = isOpen ? node.children : []

    if (kids.length === 0) {
      const y = 34 + leafY * (NODE_H + ROW_GAP)
      leafY += 1
      const pos: PositionedNode = { node, x, y, parent }
      positioned.push(pos)
      return pos
    }

    const self: PositionedNode = { node, x, y: 0, parent }
    const childPositions = kids.map((c) => place(c, depth + 1, self))
    self.y = (childPositions[0].y + childPositions[childPositions.length - 1].y) / 2
    positioned.push(self)
    return self
  }

  for (const n of topNodes) place(n, 1)

  const height = Math.max(460, ...positioned.map((p) => p.y + NODE_H + 54))
  const width = Math.max(820, ...positioned.map((p) => p.x + NODE_W + 76))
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

export default function SpendingMindMapLedger({ analysis, exact, onSelectSlice }: Props) {
  const topNodes = useMemo(() => buildCategoryTrees(analysis), [analysis])
  const allExpandable = useMemo(() => collectExpandableIds(topNodes), [topNodes])

  const [expanded, setExpanded] = useState<Set<string>>(() => {
    const init = new Set<string>()
    if (topNodes[0]) init.add(topNodes[0].id)
    return init
  })
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const [zoom, setZoom] = useState(0.84)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const dragStart = useRef({ x: 0, y: 0, ox: 0, oy: 0 })

  const { positioned, width, height } = useMemo(
    () => layoutMoneyMap(topNodes, expanded),
    [topNodes, expanded],
  )

  // Center the unified isometric tank vertically beside the expanded branches
  const tankH = Math.min(340, Math.max(250, height - 120))
  const tankYTop = Math.round((height - tankH) / 2) + 8
  const tankYBot = tankYTop + tankH

  const tankBands = useMemo<TankBand[]>(() => {
    const safePool = Math.max(1, analysis.pool)
    // Stack top-to-bottom matching the exact category node order (largest outflow at top, Still yours at bottom!)
    const out: TankBand[] = []
    let cursorY = tankYTop
    const totalShown = topNodes.reduce((s, n) => s + Math.max(0, n.amount), 0) || safePool

    for (const node of topNodes) {
      const share = Math.max(0, node.amount) / totalShown
      const h = Math.max(12, share * tankH)
      out.push({
        key: node.categoryKey,
        label: node.label,
        amount: node.amount,
        pct: node.pct,
        color: node.color,
        y: cursorY,
        h,
        anchorY: cursorY + h / 2 - TANK_DY * 0.5,
        isRemaining: node.categoryKey === "remaining",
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
    setZoom(0.84)
    setOffset({ x: 0, y: 0 })
  }

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button") || (e.target as HTMLElement).closest(".mm-band-hit")) return
    setDragging(true)
    dragStart.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y }
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return
    setOffset({
      x: dragStart.current.ox + (e.clientX - dragStart.current.x),
      y: dragStart.current.oy + (e.clientY - dragStart.current.y),
    })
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
            <span>
              {activeBand
                ? `${activeBand.label} · ${moneyLabel(activeBand.amount, activeBand.pct, exact)} (${activeBand.pct.toFixed(1)}% of pool)`
                : "Pipes drain straight from the tank into expandable branches"}
            </span>
          </div>
          <div className="fl-mindmap-actions">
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
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={() => setDragging(false)}
          onPointerLeave={() => setDragging(false)}
          onWheel={onWheel}
        >
          <div
            className="fl-mindmap-stage"
            style={{
              width,
              height,
              transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
              transformOrigin: "0 0",
            }}
          >
            {/* Unified Tank + All Pipe Connectors in one SVG layer */}
            <svg width={width} height={height} className="fl-mindmap-links" style={{ pointerEvents: "auto" }} aria-label="Money-Map tank and connectors">
              {/* Tank label header */}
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

              {/* Back + Left walls */}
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

              {/* Stratified clickable liquid bands */}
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
                    {/* Right-side nozzle dot where the branch pipe emerges */}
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

              {/* Isometric glass frame */}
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

              {/* Scale ticks */}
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

              {/* Tank bottom caption */}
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

              {/* Level-1 Pipes directly from each Tank Band -> Category Node */}
              {positioned
                .filter((p) => !p.parent)
                .map((pos) => {
                  const band = bandByKey.get(pos.node.categoryKey)
                  if (!band) return null
                  const x1 = TANK_PIPE_X
                  const y1 = band.anchorY
                  const x2 = pos.x
                  const y2 = pos.y + NODE_H / 2
                  const mx = (x1 + x2) / 2
                  const active = activeKey === pos.node.categoryKey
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

              {/* Deeper Tree Pipes (Category -> Counterparty -> Transaction) */}
              {positioned
                .filter((p) => p.parent)
                .map((pos) => {
                  const parent = pos.parent!
                  const x1 = parent.x + NODE_W
                  const y1 = parent.y + NODE_H / 2
                  const x2 = pos.x
                  const y2 = pos.y + NODE_H / 2
                  const mx = (x1 + x2) / 2
                  const active = activeKey === pos.node.categoryKey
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

            {/* Interactive Branch Nodes */}
            {positioned.map((pos) => {
              const { node } = pos
              const hasKids = node.children.length > 0
              const isOpen = expanded.has(node.id)
              const isActive = activeKey === node.categoryKey
              const dimmed = activeKey !== null && !isActive

              return (
                <div
                  key={node.id}
                  className={`fl-node depth-${node.depth} ${isActive ? "is-active" : ""} ${dimmed ? "is-dimmed" : ""}`}
                  style={{
                    left: pos.x,
                    top: pos.y,
                    width: NODE_W,
                    height: NODE_H,
                    borderLeftColor: node.color,
                  }}
                  onMouseEnter={() => setActiveKey(node.categoryKey)}
                  onMouseLeave={() => setActiveKey(null)}
                >
                  <button
                    type="button"
                    className="fl-node-body"
                    onClick={() => {
                      setActiveKey(node.categoryKey)
                      if (node.slice) onSelectSlice(node.slice)
                      else if (hasKids) toggleExpand(node.id)
                    }}
                  >
                    <span className="fl-node-label">{node.label}</span>
                    <span className="fl-node-meta">
                      <strong>{moneyLabel(node.amount, node.pct, exact)}</strong>
                      <span>· {node.pct.toFixed(0)}%</span>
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
