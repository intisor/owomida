import type { Kobo, Slice } from "../core/types"
import { fmtN, fmtN0, fmtPct } from "../core/money"

interface Props {
  rows: Slice[]
  pool: Kobo
  remaining: Kobo
  residual: { label: string; amount: Kobo }[]
  privacy: boolean
  onSelect: (slice: Slice) => void
}

const RAIL_W = 56
const ROW_H = 96
const MIN_W = 4
const MAX_W = 46

function widthFor(pct: number): number {
  return Math.max(MIN_W, MIN_W + (Math.max(0, pct) / 100) * (MAX_W - MIN_W))
}

function RiverRow({
  slice,
  pool,
  balanceBefore,
  privacy,
  onSelect,
  index,
}: {
  slice: Slice
  pool: Kobo
  balanceBefore: Kobo
  privacy: boolean
  onSelect: (s: Slice) => void
  index: number
}) {
  const after = Math.max(0, balanceBefore - slice.total)
  const wTop = widthFor((balanceBefore / pool) * 100)
  const wBottom = widthFor((after / pool) * 100)
  const thickness = Math.max(3, Math.min(52, (slice.total / pool) * 78))

  const cx = RAIL_W / 2
  const trunk = `${cx - wTop / 2},0 ${cx + wTop / 2},0 ${cx + wBottom / 2},${ROW_H} ${cx - wBottom / 2},${ROW_H}`

  return (
    <div className="grid grid-cols-[56px_32px_minmax(0,1fr)] items-stretch">
      <svg
        width={RAIL_W}
        height={ROW_H}
        viewBox={`0 0 ${RAIL_W} ${ROW_H}`}
        className="text-white/10"
        aria-hidden
      >
        <defs>
          <linearGradient id={`trunk-${index}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e8f2ff" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#e8f2ff" stopOpacity="0.1" />
          </linearGradient>
        </defs>
        <polygon points={trunk} fill={`url(#trunk-${index})`} />
        <line
          x1={cx - wTop / 2}
          y1={0}
          x2={cx - wBottom / 2}
          y2={ROW_H}
          stroke="#dbeafe"
          strokeOpacity={0.5}
          strokeWidth={1.2}
        />
      </svg>

      <svg width={32} height={ROW_H} viewBox={`0 0 32 ${ROW_H}`} aria-hidden>
        <path
          d={`M0 ${ROW_H / 2} H32`}
          stroke={slice.color}
          strokeWidth={thickness}
          strokeOpacity={0.55}
          strokeLinecap="butt"
        />
        <path
          d={`M0 ${ROW_H / 2} H32`}
          stroke={slice.color}
          strokeWidth={Math.max(1.2, thickness * 0.16)}
          strokeOpacity={0.95}
          strokeLinecap="butt"
        />
      </svg>

      <button
        onClick={() => onSelect(slice)}
        className="group relative my-1 min-h-[80px] overflow-hidden rounded-2xl border border-white/10 bg-white/[0.035] px-3 text-left transition hover:border-white/25 hover:bg-white/[0.06] active:scale-[0.995]"
      >
        <span
          className="pointer-events-none absolute inset-y-0 left-0 opacity-[0.13]"
          style={{ width: `${Math.min(100, slice.pct)}%`, background: slice.color }}
        />
        <span
          className="absolute inset-y-0 left-0 w-[3px]"
          style={{ background: slice.color }}
        />
        <span className="relative flex h-full flex-col justify-center gap-1 pl-1">
          <span className="flex items-center gap-1.5 pr-1">
            <span className="truncate text-[13px] font-medium text-white/90">
              {slice.label}
            </span>
            <span className="ml-auto shrink-0 text-[10px] text-white/35">
              {slice.count} txn{slice.count === 1 ? "" : "s"}
            </span>
          </span>
          <span className="flex items-baseline gap-2">
            <span
              className="num text-[16px] font-semibold leading-none"
              style={{ color: slice.color }}
            >
              {privacy ? fmtPct(slice.pct) : `−${fmtN0(slice.total)}`}
            </span>
            <span className="text-[10px] text-white/40">
              {privacy ? fmtN0(slice.total).replace("₦", "") : fmtPct(slice.pct)}
              {privacy ? "" : " of spend"}
            </span>
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              className="ml-auto text-white/25 transition group-hover:translate-x-0.5 group-hover:text-white/60"
            >
              <path
                d="M9 6l6 6-6 6"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        </span>
      </button>
    </div>
  )
}

export default function MoneyRiver({
  rows,
  pool,
  remaining,
  residual,
  privacy,
  onSelect,
}: Props) {
  let running = pool

  return (
    <div className="relative">
      <div className="relative overflow-hidden rounded-2xl border border-ice/30 bg-gradient-to-br from-ice/15 via-white/[0.03] to-transparent p-4">
        <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ice/80">
          Everything that came in
        </div>
        <div className="num mt-1 text-3xl font-semibold text-white">
          {privacy ? "100%" : fmtN(pool)}
        </div>
        <div className="mt-1 text-[11px] text-white/45">
          Opening balance + money that actually entered your accounts
        </div>
        <div className="mt-3 h-2 w-full rounded-full bg-ice/70" />
      </div>

      <div className="mt-1">
        {rows.map((slice, index) => {
          const balanceBefore = running
          running = running - slice.total
          return (
            <RiverRow
              key={slice.key}
              slice={slice}
              pool={pool}
              balanceBefore={balanceBefore}
              privacy={privacy}
              onSelect={onSelect}
              index={index}
            />
          )
        })}
      </div>

      <div className="grid grid-cols-[56px_32px_minmax(0,1fr)]">
        <div />
        <div />
        <div className="my-1 rounded-2xl border border-mint/40 bg-mint/10 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-mint/90">
              Still yours
            </span>
            <span className="num text-[10px] text-mint/70">
              {fmtPct(pool ? (remaining / pool) * 100 : 0)} of the pool
            </span>
          </div>
          <div className="num mt-1 text-2xl font-semibold text-mint">
            {privacy ? fmtPct(pool ? (remaining / pool) * 100 : 0) : fmtN(remaining)}
          </div>
          {!privacy && residual.length > 0 && (
            <ul className="mt-2 space-y-1">
              {residual.map((r) => (
                <li
                  key={r.label}
                  className="flex items-baseline justify-between gap-2 text-[11px] text-white/55"
                >
                  <span className="truncate">{r.label}</span>
                  <span className="num shrink-0 text-white/75">{fmtN0(r.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
