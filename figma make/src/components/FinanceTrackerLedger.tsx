import { useState } from "react"
import type { Analysis, Kobo, Txn } from "../core/types"
import type { BudgetMap } from "../core/tracker"
import { computeRunwayStats } from "../core/tracker"
import { CATEGORIES, categoryMeta } from "../core/categorize"
import { fmtN, fmtPct } from "../core/money"

interface Props {
  analysis: Analysis
  exact: boolean
  budgets: BudgetMap
  manualTxns: Txn[]
  onAddManual: (entry: {
    kind: "expense" | "income"
    amountNaira: number
    description: string
    category: string
  }) => void
  onDeleteManual: (id: string) => void
  onSetBudget: (category: string, amountKobo: Kobo) => void
}

const CAT_OPTIONS = [
  ...CATEGORIES.map((c) => ({ key: c.key, label: c.label })),
  { key: "other", label: "Uncategorised" },
]

function shortN(kobo: Kobo): string {
  const s = fmtN(kobo)
  return s.endsWith(".00") ? s.slice(0, -3) : s
}

export default function FinanceTrackerLedger({
  analysis,
  exact,
  budgets,
  manualTxns,
  onAddManual,
  onDeleteManual,
  onSetBudget,
}: Props) {
  const [kind, setKind] = useState<"expense" | "income">("expense")
  const [amount, setAmount] = useState("")
  const [desc, setDesc] = useState("")
  const [category, setCategory] = useState(
    CAT_OPTIONS.find((c) => c.key === "food")?.key ?? CAT_OPTIONS[0].key,
  )
  const [editingCat, setEditingCat] = useState<string | null>(null)
  const [capInput, setCapInput] = useState("")

  const stats = computeRunwayStats(
    analysis.pool,
    analysis.outflow,
    analysis.remaining,
    analysis.txns,
  )

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const num = Number(amount.replace(/,/g, ""))
    if (!Number.isFinite(num) || num <= 0) return
    onAddManual({
      kind,
      amountNaira: num,
      description: desc || (kind === "expense" ? categoryMeta(category).label : "Manual inflow"),
      category,
    })
    setAmount("")
    setDesc("")
  }

  const saveCap = (key: string) => {
    const num = Number(capInput.replace(/,/g, ""))
    if (Number.isFinite(num) && num >= 0) onSetBudget(key, Math.round(num * 100))
    setEditingCat(null)
    setCapInput("")
  }

  return (
    <section className="fl-tracker">
      {/* KPI Strip using existing .stat-trio rules */}
      <div className="stat-trio report-stats">
        <div className="stat">
          <span>Daily burn ({stats.spanDays}d)</span>
          <strong>{exact ? `${shortN(stats.dailyBurn)}/d` : "—"}</strong>
        </div>
        <div className="stat">
          <span>Savings rate</span>
          <strong style={{ color: stats.savingsRate >= 15 ? "var(--ledger)" : stats.savingsRate < 0 ? "var(--brick)" : "var(--ink)" }}>
            {stats.savingsRate.toFixed(0)}%
          </strong>
        </div>
        <div className="stat">
          <span>Runway</span>
          <strong>{stats.runwayDays !== null ? `${stats.runwayDays} days` : "—"}</strong>
        </div>
      </div>

      {/* Quick-add entry form inside a paper-2 well */}
      <form className="fl-tracker-form" onSubmit={handleSubmit}>
        <div className="fl-tracker-form-head">
          <div className="section-kicker" style={{ marginBottom: 0 }}>
            <span>Log</span>
            Manual cash or transfer ·{" "}
            <a href="/downloads/owomida.apk" download="owomida.apk" className="fl-text-btn">
              Get Android alert listener APK (43 KB)
            </a>
          </div>
          <div className="fl-kind-switch" role="group" aria-label="Entry type">
            <button
              type="button"
              className={kind === "expense" ? "active is-expense" : ""}
              onClick={() => setKind("expense")}
            >
              Expense
            </button>
            <button
              type="button"
              className={kind === "income" ? "active is-income" : ""}
              onClick={() => setKind("income")}
            >
              Income
            </button>
          </div>
        </div>

        <div className="fl-tracker-inputs">
          <input
            type="number"
            min="1"
            step="any"
            required
            placeholder="Amount (₦)"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="fl-input fl-input-mono"
          />
          <input
            type="text"
            placeholder="e.g. Akara, Bolt to Ikeja, freelance credit"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            className="fl-input"
          />
          {kind === "expense" && (
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="fl-input"
            >
              {CAT_OPTIONS.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          )}
          <button type="submit" className="fl-submit-btn">
            Add row
          </button>
        </div>
      </form>

      {/* Budget Caps on 1px Ledger Rules */}
      <div className="fl-tracker-block">
        <div className="section-title">
          <p className="eyebrow">Monthly category caps</p>
          <span>Click a row to set a limit</span>
        </div>
        <div className="fl-budget-list">
          {analysis.categories.slice(0, 8).map((cat) => {
            const cap = budgets[cat.key] ?? 0
            const ratio = cap > 0 ? Math.min(100, (cat.total / cap) * 100) : 0
            const over = cap > 0 && cat.total > cap
            const editing = editingCat === cat.key
            return (
              <div className="fl-budget-row" key={cat.key}>
                <div className="fl-budget-top">
                  <span className="fl-budget-label">
                    <i style={{ background: cat.color }} />
                    {cat.label}
                  </span>
                  <span className="fl-budget-right">
                    <strong className={over ? "is-over" : ""}>
                      {exact ? shortN(cat.total) : fmtPct(cat.pct)}
                    </strong>
                    {cap > 0 && !editing && (
                      <span className="fl-budget-cap">/ {shortN(cap)}</span>
                    )}
                    {!editing ? (
                      <button
                        type="button"
                        className="fl-text-btn"
                        onClick={() => {
                          setEditingCat(cat.key)
                          setCapInput(cap > 0 ? String(Math.round(cap / 100)) : "")
                        }}
                      >
                        {cap > 0 ? "Edit" : "Set cap"}
                      </button>
                    ) : (
                      <span className="fl-cap-editor">
                        <input
                          type="number"
                          min="0"
                          placeholder="₦"
                          value={capInput}
                          onChange={(e) => setCapInput(e.target.value)}
                          autoFocus
                        />
                        <button type="button" onClick={() => saveCap(cat.key)}>Save</button>
                        <button type="button" onClick={() => setEditingCat(null)}>Cancel</button>
                      </span>
                    )}
                  </span>
                </div>
                {cap > 0 && (
                  <div className="fl-budget-bar">
                    <i
                      style={{
                        width: `${ratio}%`,
                        background: over ? "var(--brick)" : ratio >= 80 ? "var(--marker)" : "var(--ledger)",
                      }}
                    />
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Manual Entries Ledger */}
      <div className="fl-tracker-block">
        <div className="section-title">
          <p className="eyebrow">Manual entries ({manualTxns.length})</p>
          <span>Stored in localStorage only</span>
        </div>
        {manualTxns.length === 0 ? (
          <p className="fl-empty-note">
            No manual entries logged yet. Cash expenses and off-statement income added above merge straight into the mind map, tank, and river.
          </p>
        ) : (
          <div className="fl-manual-list">
            {manualTxns.map((t) => (
              <div className="fl-manual-row" key={t.id}>
                <span className="fl-manual-date">{t.date}</span>
                <span className="fl-manual-desc">
                  <b>{t.description}</b>
                  <small>{t.credit > 0 ? "Income" : categoryMeta(t.category).label}</small>
                </span>
                <strong className={t.credit > 0 ? "is-income" : "is-expense"}>
                  {t.credit > 0 ? `+${shortN(t.credit)}` : `−${shortN(t.debit)}`}
                </strong>
                <button
                  type="button"
                  className="fl-text-btn"
                  onClick={() => onDeleteManual(t.id)}
                  aria-label={`Delete ${t.description}`}
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
