import { useCallback, useMemo, useRef, useState } from "react"
import type { Analysis, Kobo, Slice, Txn } from "../core/types"
import { fmtN, fmtPct, shortDate } from "../core/money"

interface MindNode {
  id: string
  label: string
  amount: Kobo
  pct: number
  count: number
  depth: 0 | 1 | 2 | 3
  color: string
  categoryKey?: string
  slice?: Slice
  children: MindNode[]
}

interface PositionedNode {
  node: MindNode
  x: number
  y: number
  parent?: PositionedNode
}

interface Props {
  analysis: Analysis
  exact: boolean
  onSelectSlice: (slice: Slice) => void
}

const NODE_W = 204
const NODE_H = 54
const COL_GAP = 64
const ROW_GAP = 14

function moneyLabel(kobo: Kobo, pct: number, exact: boolean): string {
  if (!exact) return `${pct.toFixed(1)}%`
  const rounded = fmtN(kobo)
  return rounded.endsWith(".00") ? rounded.slice(0, -3) : rounded
}

function buildMoneyTree(analysis: Analysis): MindNode {
  const safePool = Math.max(1, analysis.pool)
  const categoryNodes: MindNode[] = analysis.categories.slice(0, 8).map((cat) => {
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
    categoryNodes.push({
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

  return {
    id: "root",
    label: "Total Money Pool",
    amount: analysis.pool,
    pct: 100,
    count: analysis.outflows.length,
    depth: 0,
    color: "#14130F",
    children: categoryNodes,
  }
}

function layoutTree(root: MindNode, expanded: Set<string>) {
  let leafY = 0
  const positioned: PositionedNode[] = []

  const place = (node: MindNode, depth: number, parent?: PositionedNode): PositionedNode => {
    const x = 28 + depth * (NODE_W + COL_GAP)
    const isOpen = expanded.has(node.id)
    const kids = isOpen ? node.children : []

    if (kids.length === 0) {
      const y = 32 + leafY * (NODE_H + ROW_GAP)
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

  place(root, 0)
  const width = Math.max(700, ...positioned.map((p) => p.x + NODE_W + 76))
  const height = Math.max(390, ...positioned.map((p) => p.y + NODE_H + 56))
  return { positioned, width, height }
}

function collectExpandableIds(node: MindNode, out: string[] = []): string[] {
  if (node.children.length > 0) {
    out.push(node.id)
    for (const c of node.children) collectExpandableIds(c, out)
  }
  return out
}

/** Flat Forensic Ledger isometric cuboid tank synced 2-way with the mind map. */
function ForensicSyncTank({
  analysis,
  exact,
  activeKey,
  onFocus,
  onSelectSlice,
}: {
  analysis: Analysis
  exact: boolean
  activeKey: string | null
  onFocus: (key: string | null) => void
  onSelectSlice: (slice: Slice) => void
}) {
  const safePool = Math.max(1, analysis.pool)
  const remainPct = Math.max(0, Math.min(100, (analysis.remaining / safePool) * 100))
  const topCats = analysis.categories.slice(0, 6)
  const activeSlice = topCats.find((c) => c.key === activeKey) ?? null

  // Isometric cuboid coordinates inside 250 x 280 viewBox
  const xL = 36
  const xR = 178
  const yTop = 50
  const tankH = 186
  const yBot = yTop + tankH
  const dx = 30
  const dy = 22

  // Stack bands from bottom (Still yours) upward by outflow share
  let cursorY = yBot
  const remH = Math.max(0, (remainPct / 100) * tankH)
  const remY = cursorY - remH
  cursorY = remY

  const bands = topCats.map((cat) => {
    const shareOfPool = cat.total / safePool
    const h = Math.max(4, Math.min(cursorY - yTop, shareOfPool * tankH))
    const y = cursorY - h
    cursorY = y
    return { cat, y, h }
  })

  return (
    <aside className="fl-tank-card" aria-label="Synced money tank">
      <div className="fl-tank-head">
        <div>
          <p className="eyebrow">Ledger tank</p>
          <strong>{moneyLabel(Math.max(0, analysis.remaining), remainPct, exact)}</strong>
        </div>
        <span className="fl-tank-badge">{remainPct.toFixed(0)}% left</span>
      </div>

      <svg viewBox="0 0 250 272" className="fl-tank-svg" role="img" aria-label="Stratified cash tank">
        {/* Back wall */}
        <polygon
          points={`${xL + dx},${yTop - dy} ${xR + dx},${yTop - dy} ${xR + dx},${yBot - dy} ${xL + dx},${yBot - dy}`}
          fill="#EDE6D8"
          stroke="#BDB29C"
          strokeWidth="1"
        />
        {/* Left side wall */}
        <polygon
          points={`${xL},${yTop} ${xL + dx},${yTop - dy} ${xL + dx},${yBot - dy} ${xL},${yBot}`}
          fill="#E3DAC8"
          stroke="#BDB29C"
          strokeWidth="1"
        />
        {/* Floor */}
        <polygon
          points={`${xL},${yBot} ${xL + dx},${yBot - dy} ${xR + dx},${yBot - dy} ${xR},${yBot}`}
          fill="#D9CFBC"
        />

        {/* Remaining reserve band (bottle green ledger ink) */}
        {remH > 0.5 && (
          <g
            onMouseEnter={() => onFocus("remaining")}
            onMouseLeave={() => onFocus(null)}
            style={{
              opacity: activeKey && activeKey !== "remaining" ? 0.35 : 1,
              transition: "opacity 160ms ease",
              cursor: "pointer",
            }}
          >
            <rect x={xL} y={remY} width={xR - xL} height={remH} fill="#1C6B43" />
            <polygon
              points={`${xR},${remY} ${xR + dx},${remY - dy} ${xR + dx},${yBot - dy} ${xR},${yBot}`}
              fill="#155233"
            />
            {bands.length === 0 && (
              <polygon
                points={`${xL},${remY} ${xL + dx},${remY - dy} ${xR + dx},${remY - dy} ${xR},${remY}`}
                fill="#298455"
              />
            )}
          </g>
        )}

        {/* Stratified category outflow bands */}
        {bands.map(({ cat, y, h }) => {
          const isActive = activeKey === cat.key
          const dimmed = activeKey !== null && !isActive
          return (
            <g
              key={cat.key}
              onMouseEnter={() => onFocus(cat.key)}
              onMouseLeave={() => onFocus(null)}
              onClick={() => onSelectSlice(cat)}
              style={{
                opacity: dimmed ? 0.25 : 1,
                transition: "opacity 160ms ease",
                cursor: "pointer",
              }}
            >
              <rect x={xL} y={y} width={xR - xL} height={h} fill={cat.color} stroke="#F6F1E7" strokeWidth="0.6" />
              <polygon
                points={`${xR},${y} ${xR + dx},${y - dy} ${xR + dx},${y + h - dy} ${xR},${y + h}`}
                fill={cat.color}
                fillOpacity="0.82"
                stroke="#F6F1E7"
                strokeWidth="0.5"
              />
              <polygon
                points={`${xL},${y} ${xL + dx},${y - dy} ${xR + dx},${y - dy} ${xR},${y}`}
                fill={cat.color}
                fillOpacity="0.68"
              />
            </g>
          )
        })}

        {/* Front glass outline + ink rules */}
        <rect x={xL} y={yTop} width={xR - xL} height={tankH} fill="none" stroke="#14130F" strokeWidth="1.25" />
        <line x1={xL} y1={yTop} x2={xL + dx} y2={yTop - dy} stroke="#14130F" strokeWidth="1.1" />
        <line x1={xR} y1={yTop} x2={xR + dx} y2={yTop - dy} stroke="#14130F" strokeWidth="1.1" />
        <line x1={xL + dx} y1={yTop - dy} x2={xR + dx} y2={yTop - dy} stroke="#14130F" strokeWidth="1.1" />
        <line x1={xR + dx} y1={yTop - dy} x2={xR + dx} y2={yBot - dy} stroke="#14130F" strokeWidth="1.1" />

        {/* Gauge ticks */}
        {[0, 25, 50, 75, 100].map((mark) => {
          const gy = yBot - (mark / 100) * tankH
          return (
            <g key={mark}>
              <line x1={xL - 6} y1={gy} x2={xL} y2={gy} stroke="#8A8273" strokeWidth="1" />
              <text
                x={xL - 9}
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
      </svg>

      <div className="fl-tank-foot">
        {activeSlice ? (
          <>
            <span className="fl-tank-dot" style={{ background: activeSlice.color }} />
            <div>
              <b>{activeSlice.label}</b>
              <p>
                {moneyLabel(activeSlice.total, activeSlice.pct, exact)} · {fmtPct(activeSlice.pct)} of spend
              </p>
            </div>
          </>
        ) : activeKey === "remaining" ? (
          <>
            <span className="fl-tank-dot" style={{ background: "#1C6B43" }} />
            <div>
              <b>Still yours</b>
              <p>{moneyLabel(Math.max(0, analysis.remaining), remainPct, exact)} unspent reserve</p>
            </div>
          </>
        ) : (
          <p className="fl-tank-hint">
            Hover or click any branch or tank band to isolate its share.
          </p>
        )}
      </div>
    </aside>
  )
}

export default function SpendingMindMapLedger({ analysis, exact, onSelectSlice }: Props) {
  const tree = useMemo(() => buildMoneyTree(analysis), [analysis])
  const allExpandable = useMemo(() => collectExpandableIds(tree), [tree])

  const [expanded, setExpanded] = useState<Set<string>>(() => {
    const init = new Set<string>(["root"])
    if (tree.children[0]) init.add(tree.children[0].id)
    return init
  })
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const [zoom, setZoom] = useState(0.8)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const dragStart = useRef({ x: 0, y: 0, ox: 0, oy: 0 })

  const { positioned, width, height } = useMemo(
    () => layoutTree(tree, expanded),
    [tree, expanded],
  )

  const toggleExpand = useCallback((id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const allExpanded = allExpandable.every((id) => expanded.has(id))
  const toggleAll = () => {
    setExpanded(allExpanded ? new Set(["root"]) : new Set(allExpandable))
  }

  const resetView = () => {
    setZoom(0.8)
    setOffset({ x: 0, y: 0 })
  }

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return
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

  return (
    <section className={`fl-mindmap-section ${fullscreen ? "is-fullscreen" : ""}`}>
      <div className="fl-mindmap-grid">
        <div className="fl-mindmap-frame">
          <div className="fl-mindmap-bar">
            <div className="fl-mindmap-title">
              <p className="eyebrow">Spending mind map</p>
              <span>Click chevron to branch · click any node for evidence</span>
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
              <svg width={width} height={height} className="fl-mindmap-links" aria-hidden="true">
                {positioned.map((pos) => {
                  if (!pos.parent) return null
                  const x1 = pos.parent.x + NODE_W
                  const y1 = pos.parent.y + NODE_H / 2
                  const x2 = pos.x
                  const y2 = pos.y + NODE_H / 2
                  const mx = (x1 + x2) / 2
                  const active = activeKey && pos.node.categoryKey === activeKey
                  const dimmed = activeKey && pos.node.categoryKey !== activeKey
                  const sw = Math.max(1.25, Math.min(4, (pos.node.pct / 35) * 3.2))
                  return (
                    <path
                      key={`${pos.parent.node.id}->${pos.node.id}`}
                      d={`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`}
                      fill="none"
                      stroke={active ? pos.node.color : dimmed ? "#D9CFBC" : pos.node.color}
                      strokeOpacity={active ? 1 : dimmed ? 0.55 : 0.65}
                      strokeWidth={active ? sw + 1 : sw}
                    />
                  )
                })}
              </svg>

              {positioned.map((pos) => {
                const { node } = pos
                const hasKids = node.children.length > 0
                const isOpen = expanded.has(node.id)
                const isActive = activeKey && node.categoryKey === activeKey
                const dimmed = activeKey && node.categoryKey && node.categoryKey !== activeKey

                return (
                  <div
                    key={node.id}
                    className={`fl-node depth-${node.depth} ${isActive ? "is-active" : ""} ${dimmed ? "is-dimmed" : ""}`}
                    style={{
                      left: pos.x,
                      top: pos.y,
                      width: NODE_W,
                      height: NODE_H,
                      borderLeftColor: node.depth === 0 ? "#14130F" : node.color,
                    }}
                    onMouseEnter={() => node.categoryKey && setActiveKey(node.categoryKey)}
                    onMouseLeave={() => setActiveKey(null)}
                  >
                    <button
                      type="button"
                      className="fl-node-body"
                      onClick={() => {
                        if (node.categoryKey) setActiveKey(node.categoryKey)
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

        <ForensicSyncTank
          analysis={analysis}
          exact={exact}
          activeKey={activeKey}
          onFocus={setActiveKey}
          onSelectSlice={onSelectSlice}
        />
      </div>
    </section>
  )
}
