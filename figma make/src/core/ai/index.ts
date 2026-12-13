import { buildEntities, fingerprint, type EntitySummary } from "../entities"
import { titleCase } from "../parsers/shared"
import type { Analysis } from "../types"
import { AiError, buildPayload, classifyEntities } from "./classify"
import {
  CACHE_KEY,
  LEGACY_KEYS,
  OVERRIDE_KEY,
  RETIRED_MODELS,
  STORAGE_KEY,
  defaultConfig,
  providerFor,
} from "./providers"
import type { AiConfig, AiProgress, AiResult, AiSuggestion } from "./types"

/** Keep each request small enough that a 70b model still returns clean JSON. */
const CHUNK_SIZE = 30

/**
 * The app was called IntiMonie until December 2026. Anyone who saved a key,
 * a cache or a category override under the old names keeps it: move once, on
 * load, then drop the old entries so storage does not grow two copies.
 */
function adoptLegacyKeys() {
  try {
    for (const [oldKey, newKey] of Object.entries(LEGACY_KEYS)) {
      const value = localStorage.getItem(oldKey)
      if (!value) continue
      if (!localStorage.getItem(newKey)) localStorage.setItem(newKey, value)
      localStorage.removeItem(oldKey)
    }
  } catch {
    /* private mode — nothing to migrate, nothing to lose */
  }
}

adoptLegacyKeys()

interface CachedVerdict {
  category: string
  confidence: number
  reason?: string
}

type Cache = Record<string, CachedVerdict>

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return { ...fallback, ...(JSON.parse(raw) as object) } as T
  } catch {
    return fallback
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* private mode / quota — the app still works, it just forgets */
  }
}

export function loadConfig(): AiConfig {
  const config = read<AiConfig>(STORAGE_KEY, defaultConfig())
  const provider = providerFor(config.provider)
  const stored = (config.model ?? "").trim()
  // A model we shipped last year may already be shut down — upgrade in place.
  const model = RETIRED_MODELS[stored] ?? (stored || provider.model)
  return {
    ...config,
    model,
    includeNames: config.includeNames ?? true,
  }
}

export function saveConfig(config: AiConfig) {
  write(STORAGE_KEY, config)
}

export function loadOverrides(): Record<string, string> {
  try {
    const raw = localStorage.getItem(OVERRIDE_KEY)
    return raw ? (JSON.parse(raw) as Record<string, string>) : {}
  } catch {
    return {}
  }
}

export function saveOverrides(overrides: Record<string, string>) {
  write(OVERRIDE_KEY, overrides)
}

/** Entities are the unit of classification: one person/vendor, all their debits. */
export function entityList(analysis: Analysis): EntitySummary[] {
  return buildEntities(analysis.outflows, (txn) =>
    titleCase(txn.person ?? "Unlabelled / POS"),
  ).map((entity, index) => ({ ...entity, id: `e${index + 1}` }))
}

export function isConfigured(config: AiConfig): boolean {
  if (!config.apiKey.trim()) return false
  if (config.provider === "custom" && !config.baseUrl?.trim()) return false
  return Boolean(config.model.trim())
}

function signature(entity: EntitySummary): string {
  return fingerprint(
    [entity.banks.join("/"), entity.count, Math.round(entity.total / 100), entity.notes.join("~")].join("|"),
  )
}

/**
 * One pass, many small requests, cached locally by a non-identifying hash. Run
 * it twice on the same month and the second run makes zero network calls.
 */
export async function runAiPass(
  analysis: Analysis,
  config: AiConfig,
  onProgress?: (progress: AiProgress) => void,
  signal?: AbortSignal,
): Promise<AiResult> {
  if (!isConfigured(config)) {
    throw new AiError(
      "No API key yet.",
      "Paste a key for Gemini, OpenRouter, Groq or OpenAI. It stays in this browser.",
    )
  }

  const entities = entityList(analysis)
  const cache = read<Cache>(CACHE_KEY, {})
  const suggestions: AiSuggestion[] = []
  const pending: EntitySummary[] = []

  for (const entity of entities) {
    const cached = cache[signature(entity)]
    if (cached) {
      suggestions.push({
        key: entity.key,
        category: cached.category,
        confidence: cached.confidence,
        reason: cached.reason,
        previous: entity.current,
      })
    } else if (entity.current === "people" || entity.current === "other") {
      pending.push(entity)
    }
  }

  const chunks: EntitySummary[][] = []
  for (let i = 0; i < pending.length; i += CHUNK_SIZE) {
    chunks.push(pending.slice(i, i + CHUNK_SIZE))
  }

  const total = chunks.length
  let insights: AiResult["insights"] = []
  let verdict = ""
  let done = 0

  for (const chunk of chunks) {
    onProgress?.({
      done,
      total,
      label: `Reading ${chunk.length} counterpart${chunk.length === 1 ? "y" : "ies"}…`,
    })

    const payload = buildPayload(analysis, chunk, config.includeNames)
    const result = await classifyEntities(config, payload, chunk, signal)

    for (const item of result.suggestions) {
      const entity = chunk.find((e) => e.key === item.key)
      if (!entity) continue
      suggestions.push(item)
      cache[signature(entity)] = {
        category: item.category,
        confidence: item.confidence,
        reason: item.reason,
      }
    }

    if (result.insights.length > insights.length) insights = result.insights
    if (!verdict && result.verdict) verdict = result.verdict

    done += 1
    onProgress?.({ done, total, label: "Thinking about the pattern…" })
  }

  if (total === 0) {
    onProgress?.({ done: 1, total: 1, label: "Nothing left to guess." })
  }

  write(CACHE_KEY, cache)

  return {
    suggestions: suggestions.filter((s) => s.category !== s.previous),
    insights,
    verdict,
    model: config.model,
    chunks: total,
  }
}

/** Merge accepted AI/manual decisions into the persisted override map. */
export function mergeOverrides(
  current: Record<string, string>,
  accepted: AiSuggestion[],
): Record<string, string> {
  const next = { ...current }
  for (const item of accepted) next[item.key] = item.category
  return next
}
