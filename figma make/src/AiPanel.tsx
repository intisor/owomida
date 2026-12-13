import { useEffect } from "react"
import { PROVIDERS, providerFor } from "./core/ai/providers"
import type { AiConfig, AiProgress, AiResult } from "./core/ai/types"

export interface AiPanelProps {
  open: boolean
  onClose: () => void
  config: AiConfig
  onConfig: (config: AiConfig) => void
  ready: boolean
  running: boolean
  progress: AiProgress | null
  result: AiResult | null
  error: string | null
  entityCount: number
  onRun: () => void
  onCancel: () => void
  onApply: () => void
  onDiscard: () => void
}

export default function AiPanel({
  open,
  onClose,
  config,
  onConfig,
  ready,
  running,
  progress,
  result,
  error,
  entityCount,
  onRun,
  onCancel,
  onApply,
  onDiscard,
}: AiPanelProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, onClose])

  if (!open) return null

  const provider = providerFor(config.provider)
  const pct =
    progress && progress.total > 0
      ? Math.min(100, Math.round((progress.done / progress.total) * 100))
      : 0

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section
        className="sheet detail-sheet ai-sheet"
        onClick={(event) => event.stopPropagation()}
        aria-label="Optional AI classification"
      >
        <div className="sheet-handle" />
        <button className="sheet-close" onClick={onClose} aria-label="Close">
          ×
        </button>
        <p className="eyebrow">Optional AI pass</p>
        <h2>Sharpen the labels</h2>
        <p className="sheet-summary">
          Only counterparties, counts, totals and short notes are sent — never full
          statements, balances or account numbers. Your key stays in this browser.
        </p>

        <div className="ai-form">
          <div className="ai-row">
            <label htmlFor="ai-provider">Provider</label>
            <select
              id="ai-provider"
              value={config.provider}
              onChange={(event) => {
                const next = providerFor(event.target.value as AiConfig["provider"])
                onConfig({ ...config, provider: next.id, model: next.model })
              }}
            >
              {PROVIDERS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          {config.provider === "custom" && (
            <div className="ai-row">
              <label htmlFor="ai-base">Base URL</label>
              <input
                id="ai-base"
                type="url"
                inputMode="url"
                placeholder="http://localhost:11434/v1"
                value={config.baseUrl ?? ""}
                onChange={(event) => onConfig({ ...config, baseUrl: event.target.value })}
              />
            </div>
          )}

          <div className="ai-row">
            <label htmlFor="ai-model">Model</label>
            <input
              id="ai-model"
              type="text"
              spellCheck={false}
              list="ai-models"
              value={config.model}
              onChange={(event) => onConfig({ ...config, model: event.target.value })}
            />
            <datalist id="ai-models">
              {provider.suggestions.map((model) => (
                <option key={model} value={model} />
              ))}
            </datalist>
          </div>

          <div className="ai-row">
            <label htmlFor="ai-key">API key</label>
            <input
              id="ai-key"
              type="password"
              autoComplete="off"
              spellCheck={false}
              placeholder="Paste the key you created"
              value={config.apiKey}
              onChange={(event) => onConfig({ ...config, apiKey: event.target.value })}
            />
            {provider.keyUrl && (
              <a className="ai-link" href={provider.keyUrl} target="_blank" rel="noreferrer">
                Create a {provider.label} key ↗
              </a>
            )}
          </div>

          <label className="ai-check">
            <input
              type="checkbox"
              checked={config.includeNames}
              onChange={(event) => onConfig({ ...config, includeNames: event.target.checked })}
            />
            <span>
              Send counterparty names
              <small>
                Off means “Entity 1, Entity 2…”. Categories still improve, but reasons get
                blunter.
              </small>
            </span>
          </label>
        </div>

        {error && <p className="ai-error">{error}</p>}

        {running && (
          <div className="ai-progress">
            <div>
              <i style={{ width: `${pct}%` }} />
            </div>
            <span>{progress?.label ?? "Starting…"}</span>
          </div>
        )}

        {result && !running && (
          <div className="ai-result">
            <p className="eyebrow">Ready to apply</p>
            {result.verdict && <p className="ai-verdict">“{result.verdict}”</p>}
            <ul>
              {result.suggestions.slice(0, 8).map((item, index) => (
                <li key={`${item.key}-${index}`}>
                  <span>{item.category}</span>
                  <small>{item.reason || `was ${item.previous}`}</small>
                </li>
              ))}
            </ul>
            <p className="ai-note">
              {result.suggestions.length === 0
                ? "Nothing left to guess — your dictionary already covers this month."
                : `${result.suggestions.length} reclassification${
                    result.suggestions.length === 1 ? "" : "s"
                  } across ${entityCount} counterparties.`}
              {result.chunks > 0 && ` ${result.chunks} request${result.chunks === 1 ? "" : "s"} · ${result.model}.`}
            </p>
          </div>
        )}

        <div className="ai-actions">
          {running ? (
            <button className="primary-button" onClick={onCancel}>
              Stop
            </button>
          ) : result ? (
            <>
              <button className="primary-button" onClick={onApply}>
                Apply {result.suggestions.length} change
                {result.suggestions.length === 1 ? "" : "s"}
              </button>
              <button className="ai-secondary" onClick={onDiscard}>
                Discard
              </button>
            </>
          ) : (
            <button className="primary-button" onClick={onRun} disabled={!ready}>
              {ready ? "Run classification" : "Add a key first"}
            </button>
          )}
          <span className="ai-note">
            {entityCount} counterpart{entityCount === 1 ? "y" : "ies"} in this month
          </span>
        </div>
      </section>
    </div>
  )
}
