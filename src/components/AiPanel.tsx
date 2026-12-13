import { useMemo, useRef, useState } from "react"
import {
  AlertTriangle,
  Check,
  ExternalLink,
  KeyRound,
  Loader2,
  ShieldCheck,
  Sparkles,
  Wand2,
} from "lucide-react"
import { Sheet } from "./Sheet"
import { CATEGORIES, categoryMeta } from "../core/categorize"
import { fmtN0, fmtPct } from "../core/money"
import {
  entityList,
  isConfigured,
  loadConfig,
  loadOverrides,
  mergeOverrides,
  runAiPass,
  saveConfig,
} from "../core/ai"
import { PROVIDERS, providerFor } from "../core/ai/providers"
import type { AiConfig, AiResult, AiSuggestion } from "../core/ai/types"
import type { Analysis } from "../core/types"

interface Props {
  analysis: Analysis
  onApply: (overrides: Record<string, string>) => void
  onResult?: (result: AiResult) => void
  onClose: () => void
}

const CATEGORY_OPTIONS = [...CATEGORIES, categoryMeta("other")]

function confidenceTone(value: number): string {
  if (value >= 0.85) return "bg-mint"
  if (value >= 0.6) return "bg-amber"
  return "bg-ember"
}

export default function AiPanel({ analysis, onApply, onResult, onClose }: Props) {
  const [config, setConfig] = useState<AiConfig>(() => loadConfig())
  const [editing, setEditing] = useState(() => !isConfigured(loadConfig()))
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<string | null>(null)
  const [result, setResult] = useState<AiResult | null>(null)
  const [error, setError] = useState<{ message: string; hint?: string } | null>(null)
  const [rejected, setRejected] = useState<Record<string, boolean>>({})
  const [manual, setManual] = useState<Record<string, string>>({})
  const resultsRef = useRef<HTMLDivElement>(null)

  const entities = useMemo(() => entityList(analysis), [analysis])
  const ambiguous = useMemo(
    () => entities.filter((e) => e.current === "people" || e.current === "other"),
    [entities],
  )
  const saved = loadOverrides()

  const provider = providerFor(config.provider)
  const ready = isConfigured(config)

  const accepted: AiSuggestion[] = (result?.suggestions ?? []).filter(
    (s) => !rejected[s.key],
  )
  const manualChanges = Object.entries(manual).filter(
    ([key, value]) => value && saved[key] !== value,
  )
  const changeCount = accepted.length + manualChanges.length

  function update(patch: Partial<AiConfig>) {
    setConfig((prev) => {
      const next = { ...prev, ...patch }
      saveConfig(next)
      return next
    })
  }

  function pickProvider(id: AiConfig["provider"]) {
    update({ provider: id, model: providerFor(id).model })
  }

  async function run() {
    setBusy(true)
    setError(null)
    setResult(null)
    setRejected({})
    try {
      const next = await runAiPass(analysis, config, (p) =>
        setProgress(p.total > 0 ? `${p.label} (${p.done}/${p.total})` : p.label),
      )
      setResult(next)
      onResult?.(next)
      requestAnimationFrame(() =>
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      )
      if (!next.suggestions.length) {
        setError({
          message: "Nothing to re-classify.",
          hint: "The local dictionary already handled every counterparty in these statements.",
        })
      }
    } catch (err) {
      const e = err as Error & { hint?: string }
      setError({ message: e.message || "The AI pass failed.", hint: e.hint })
    } finally {
      setBusy(false)
      setProgress(null)
    }
  }

  function apply() {
    let next = mergeOverrides(saved, accepted)
    for (const [key, value] of manualChanges) next[key] = value
    onApply(next)
    onClose()
  }

  return (
    <Sheet
      title="AI categorisation"
      subtitle={
        <span className="flex items-center gap-1.5">
          <Sparkles size={11} className="text-ice" />
          {result ? `${result.suggestions.length} suggestions · ${result.model}` : "Optional · bring your own key"}
        </span>
      }
      onClose={onClose}
    >
      <div className="space-y-5 px-5 py-4">
        {/* ---- provider -------------------------------------------------- */}
        {editing ? (
        <section>
          <div className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/35">
            <Wand2 size={12} /> Which model reads your month
          </div>
          <div className="grid grid-cols-2 gap-2">
            {PROVIDERS.map((p) => (
              <button
                key={p.id}
                onClick={() => pickProvider(p.id)}
                className={`rounded-xl border px-3 py-2.5 text-left transition ${
                  config.provider === p.id
                    ? "border-ice/50 bg-ice/10"
                    : "border-white/10 bg-white/[0.025] hover:border-white/25"
                }`}
              >
                <div className="text-[12px] font-semibold text-white/90">{p.label}</div>
                <div className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-white/40">
                  {p.blurb}
                </div>
              </button>
            ))}
          </div>

          <div className="mt-3 space-y-2">
            {config.provider === "custom" && (
              <label className="block">
                <span className="text-[10.5px] text-white/45">Endpoint base URL</span>
                <input
                  value={config.baseUrl ?? ""}
                  onChange={(e) => update({ baseUrl: e.target.value })}
                  placeholder="http://localhost:11434/v1"
                  className="mt-1 w-full rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 text-[12.5px] text-white outline-none placeholder:text-white/25 focus:border-ice/50"
                />
              </label>
            )}

            <label className="block">
              <span className="flex items-center gap-1 text-[10.5px] text-white/45">
                <KeyRound size={10} /> API key
              </span>
              <input
                type="password"
                value={config.apiKey}
                onChange={(e) => update({ apiKey: e.target.value })}
                placeholder="paste the key — stored in this browser only"
                autoComplete="off"
                spellCheck={false}
                className="mt-1 w-full rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 font-mono text-[12px] text-white outline-none placeholder:font-sans placeholder:text-white/25 focus:border-ice/50"
              />
            </label>

            <div className="flex gap-2">
              <label className="min-w-0 flex-1">
                <span className="text-[10.5px] text-white/45">Model</span>
                <input
                  value={config.model}
                  onChange={(e) => update({ model: e.target.value })}
                  placeholder={provider.model}
                  spellCheck={false}
                  list="ai-model-options"
                  className="mt-1 w-full rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 font-mono text-[11.5px] text-white outline-none placeholder:text-white/25 focus:border-ice/50"
                />
                <datalist id="ai-model-options">
                  {provider.suggestions.map((model) => (
                    <option key={model} value={model} />
                  ))}
                </datalist>
              </label>
              {provider.keyUrl && (
                <a
                  href={provider.keyUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-[18px] inline-flex shrink-0 items-center gap-1 self-start rounded-xl border border-white/12 px-3 py-2 text-[11px] text-white/60 hover:text-white"
                >
                  Get key <ExternalLink size={10} />
                </a>
              )}
            </div>
            <p className="text-[10px] text-white/30">{provider.cost}</p>
          </div>

          <div className="mt-2 flex items-start gap-2 rounded-xl border border-white/8 bg-white/[0.02] px-3 py-2.5">
            <ShieldCheck size={13} className="mt-0.5 shrink-0 text-mint" />
            <div className="text-[10.5px] leading-relaxed text-white/45">
              Only what is needed for classification is sent: counterparty name, how
              many payments, the total, the hour and short narration notes.{" "}
              <button
                onClick={() => update({ includeNames: !config.includeNames })}
                className={`font-semibold ${config.includeNames ? "text-ice" : "text-mint"}`}
              >
                {config.includeNames ? "Send names (better accuracy)" : "Send aliases only"}
              </button>{" "}
              — tap to switch. Balances and account numbers are never included.
            </div>
          </div>

          <button
            onClick={() => setEditing(false)}
            disabled={!ready}
            className="mt-2 w-full rounded-xl border border-white/12 py-2 text-[11.5px] font-medium text-white/60 transition hover:text-white disabled:opacity-30"
          >
            {ready ? "Done — remember this key" : "Fill in the fields above"}
          </button>
        </section>
        ) : (
          <button
            onClick={() => setEditing(true)}
            className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/[0.025] px-3 py-2.5 text-left transition hover:border-white/25"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-ice/15 text-ice">
              <Wand2 size={13} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12px] font-medium text-white/85">
                {provider.label} · {config.model}
              </span>
              <span className="block text-[10px] text-white/35">
                Key saved in this browser · {config.includeNames ? "names sent" : "aliases only"}
              </span>
            </span>
            <span className="shrink-0 text-[11px] text-ice">Change</span>
          </button>
        )}

        {/* ---- run ------------------------------------------------------- */}
        <button
          onClick={() => void run()}
          disabled={busy || !ready}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-white py-2.5 text-[12.5px] font-semibold text-void transition hover:bg-white/85 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {busy ? (
            <>
              <Loader2 size={14} className="animate-spin" /> {progress ?? "Working…"}
            </>
          ) : (
            <>
              <Sparkles size={14} /> Run AI pass on {ambiguous.length} unclear{" "}
              {ambiguous.length === 1 ? "entity" : "entities"}
            </>
          )}
        </button>
        {!ready && (
          <p className="-mt-3 text-center text-[10.5px] text-white/30">
            Add a key to enable this. Everything below still works by hand.
          </p>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-amber/25 bg-amber/[0.07] px-3 py-2.5">
            <AlertTriangle size={13} className="mt-0.5 shrink-0 text-amber" />
            <div className="text-[11px] leading-relaxed text-amber/90">
              <div className="font-semibold">{error.message}</div>
              {error.hint && <div className="mt-0.5 text-amber/65">{error.hint}</div>}
            </div>
          </div>
        )}

        <div ref={resultsRef} />

        {result?.verdict && (
          <div className="rounded-2xl border border-ice/25 bg-ice/[0.07] p-4">
            <div className="text-[9.5px] font-semibold uppercase tracking-[0.15em] text-ice/70">
              The model's read
            </div>
            <p className="mt-1.5 text-[13px] leading-relaxed text-white/85">
              {result.verdict}
            </p>
            {result.insights.length > 0 && (
              <ul className="mt-3 space-y-2 border-t border-white/10 pt-3">
                {result.insights.map((insight) => (
                  <li key={insight.title}>
                    <div className="text-[11.5px] font-semibold text-white/80">
                      {insight.title}
                    </div>
                    <div className="text-[11px] leading-relaxed text-white/45">
                      {insight.body}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* ---- suggestions ---------------------------------------------- */}
        {(result?.suggestions.length ?? 0) > 0 && (
          <section>
            <div className="flex items-baseline justify-between">
              <h3 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/35">
                Suggested changes
              </h3>
              <span className="text-[10px] text-white/30">
                {accepted.length}/{result!.suggestions.length} kept
              </span>
            </div>
            <div className="mt-2 overflow-hidden rounded-xl border border-white/8">
              {result!.suggestions.map((item) => {
                const entity = entities.find((e) => e.key === item.key)
                const off = rejected[item.key]
                return (
                  <button
                    key={item.key}
                    onClick={() =>
                      setRejected((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                    }
                    className={`flex w-full items-start gap-2.5 border-b border-white/5 px-3 py-2.5 text-left last:border-0 transition ${
                      off ? "opacity-35" : "bg-white/[0.02] hover:bg-white/[0.05]"
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border ${
                        off
                          ? "border-white/20"
                          : "border-mint/60 bg-mint/20 text-mint"
                      }`}
                    >
                      {!off && <Check size={10} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-1.5">
                        <span className="truncate text-[12px] text-white/85">
                          {entity?.name ?? item.key}
                        </span>
                        <span className="num shrink-0 text-[10px] text-white/30">
                          {entity ? fmtN0(entity.total) : ""}
                        </span>
                      </span>
                      <span className="mt-0.5 flex items-center gap-1.5 text-[10.5px]">
                        <span className="text-white/35">{categoryMeta(item.previous).label}</span>
                        <span className="text-white/20">→</span>
                        <span style={{ color: categoryMeta(item.category).color }}>
                          {categoryMeta(item.category).label}
                        </span>
                        <span className="text-white/20">·</span>
                        <span className="text-white/35">{fmtPct(item.confidence * 100, 0)}</span>
                      </span>
                      <span className="mt-1 flex items-center gap-2">
                        <span className="h-1 w-16 overflow-hidden rounded-full bg-white/8">
                          <span
                            className={`block h-full ${confidenceTone(item.confidence)}`}
                            style={{ width: `${Math.round(item.confidence * 100)}%` }}
                          />
                        </span>
                        {item.reason && (
                          <span className="truncate text-[10px] italic text-white/30">
                            {item.reason}
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>
          </section>
        )}

        {/* ---- manual review -------------------------------------------- */}
        <section>
          <h3 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/35">
            Fix by hand — no key needed
          </h3>
          <p className="mt-1 text-[10.5px] leading-relaxed text-white/30">
            These counterparties are still vague. Pick a category and every payment
            to them is recategorised.
          </p>
          <div className="mt-2 space-y-1.5">
            {ambiguous.slice(0, 12).map((entity) => {
              const value = manual[entity.key] ?? saved[entity.key] ?? ""
              return (
                <div
                  key={entity.key}
                  className="flex items-center gap-2 rounded-xl border border-white/8 bg-white/[0.02] px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[12px] text-white/80">{entity.name}</div>
                    <div className="text-[10px] text-white/30">
                      {entity.count} payment{entity.count === 1 ? "" : "s"} ·{" "}
                      {fmtN0(entity.total)} · {entity.banks.join(" + ")}
                    </div>
                  </div>
                  <select
                    value={value}
                    onChange={(e) =>
                      setManual((prev) => ({ ...prev, [entity.key]: e.target.value }))
                    }
                    className="max-w-[128px] shrink-0 rounded-lg border border-white/12 bg-panel-2 px-1.5 py-1 text-[11px] text-white/80 outline-none focus:border-ice/50"
                  >
                    <option value="">Keep as is</option>
                    {CATEGORY_OPTIONS.map((cat) => (
                      <option key={cat.key} value={cat.key}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>
              )
            })}
            {ambiguous.length === 0 && (
              <p className="rounded-xl border border-mint/20 bg-mint/[0.05] px-3 py-2.5 text-[11px] text-mint/80">
                Every counterparty already has a specific category. Nothing to fix.
              </p>
            )}
          </div>
        </section>
      </div>

      <div className="sticky bottom-0 border-t border-white/8 bg-panel/95 px-5 py-3 backdrop-blur">
        <div className="flex items-center gap-3">
          <span className="text-[10.5px] text-white/35">
            {changeCount
              ? `${changeCount} change${changeCount === 1 ? "" : "s"} ready`
              : "No changes selected"}
          </span>
          <button
            onClick={apply}
            disabled={changeCount === 0}
            className="ml-auto rounded-full bg-mint px-4 py-2 text-[12px] font-semibold text-void transition hover:bg-mint/90 disabled:cursor-not-allowed disabled:opacity-30"
          >
            Apply
          </button>
        </div>
      </div>
    </Sheet>
  )
}
