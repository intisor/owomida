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
          <strong
            style={{
              color:
                stats.savingsRate >= 15
                  ? "var(--ledger)"
                  : stats.savingsRate < 0
                    ? "var(--brick)"
                    : "var(--ink)",
            }}
          >
            {stats.savingsRate.toFixed(0)}%
          </strong>
        </div>
        <div className="stat">
          <span>Runway</span>
          <strong>{stats.runwayDays !== null ? `${stats.runwayDays} days` : "—"}</strong>
        </div>
      </div>

      {/* Hero: Frictionless Android Alert Listener APK (NOT manual logging homework) */}
      <div className="fl-apk-card">
        <div className="fl-apk-top">
          <div>
            <p className="eyebrow">Automatic tracking · Android APK</p>
            <h3>Stop logging expenses by hand.</h3>
            <p className="fl-apk-lede">
              Install the 43 KB Owomida Android listener. It catches bank debit and credit
              alerts as they arrive and stores them locally in SQLite WAL — zero typing,
              zero BVN, zero cloud upload.
            </p>
          </div>
          <a
            href="/downloads/owomida.apk"
            download="owomida.apk"
            className="primary-button fl-apk-cta"
          >
            Download APK (43 KB)
          </a>
        </div>

        <div className="fl-apk-steps">
          <div>
            <span>01</span>
            <b>Install the APK</b>
            <small>Tiny native Kotlin listener signed for clean in-place updates.</small>
          </div>
          <div>
            <span>02</span>
            <b>Allow notification access</b>
            <small>Android asks once so the service can read incoming bank alert banners.</small>
          </div>
          <div>
            <span>03</span>
            <b>Forget about it</b>
            <small>Debits and credits log themselves into your ledger while you live your life.</small>
          </div>
        </div>

        <div className="fl-privacy-strip">
          <span className="fl-privacy-badge">STRICT REDACTION</span>
          <p>
            <strong>Non-bank alerts are ignored and redacted immediately.</strong> Any
            notification or SMS that is not a bank debit/credit alert — including{" "}
            <mark className="marker">OTPs, 2FA codes,</mark> login pins, WhatsApp messages,
            and promos — is dropped in memory before anything ever touches local storage.
          </p>
        </div>
      </div>

      {/* Budget Caps on 1px Ledger Rules */}
      <div className="fl-tracker-block">
        <div className="section-title">
          <p className="eyebrow">Monthly category caps</p>
          <span>Tracked against statement &amp; alert totals</span>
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

      {/* Optional collapsed cash-only entry so manual logging stays out of the way */}
      <details className="fl-cash-details" open={manualTxns.length > 0}>
        <summary>
          + Add an off-alert cash expense (optional)
          {manualTxns.length > 0 ? ` · ${manualTxns.length} logged` : ""}
        </summary>

        <form className="fl-tracker-form" onSubmit={handleSubmit}>
          <div className="fl-tracker-form-head">
            <div className="section-kicker" style={{ marginBottom: 0 }}>
              <span>Cash</span>
              Saved locally in this browser only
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
              placeholder="e.g. Cash akara, bus fare"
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

        {manualTxns.length > 0 && (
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
      </details>
    </section>
  )
}
