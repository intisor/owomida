import type { AiConfig, ProviderId } from "./types"

export interface ProviderDef {
  id: ProviderId
  label: string
  baseUrl: string
  model: string
  keyUrl: string
  blurb: string
  cost: string
  /** cheap alternates, offered as a datalist in the panel */
  suggestions: string[]
}

/**
 * Everything here speaks the OpenAI chat-completions shape, so one client and
 * one prompt work across providers. Keys never leave the browser except to the
 * provider you picked.
 *
 * Model IDs verified against the vendors' docs on 10 December 2026:
 * Gemini 2.5 Flash was retired on 1 December 2026 and now reroutes to
 * gemini-3.5-flash-lite, so that is the default here.
 */
export const PROVIDERS: ProviderDef[] = [
  {
    id: "gemini",
    label: "Google Gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    model: "gemini-3.5-flash-lite",
    keyUrl: "https://aistudio.google.com/api-keys",
    blurb: "Best default. Free tier, cheap, strong Nigerian-context reading, clean JSON.",
    cost: "free tier · $0.30 / $2.50 per 1M tokens",
    suggestions: [
      "gemini-3.5-flash-lite",
      "gemini-3.6-flash",
      "gemini-3.8-flash",
      "gemini-4-hydrogen",
      "gemini-4-carbon",
    ],
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    model: "google/gemini-3.5-flash-lite",
    keyUrl: "https://openrouter.ai/keys",
    blurb: "Most reliable from a browser (CORS-friendly). One key, every model.",
    cost: "pay per token, no subscription",
    suggestions: [
      "google/gemini-3.5-flash-lite",
      "google/gemini-3.7-flash",
      "google/gemini-3.8-flash",
      "openai/gpt-5.4-mini",
    ],
  },
  {
    id: "groq",
    label: "Groq",
    baseUrl: "https://api.groq.com/openai/v1",
    model: "openai/gpt-oss-120b",
    keyUrl: "https://console.groq.com/keys",
    blurb: "Fastest answers of the bunch. Generous free tier, open-weight models.",
    cost: "free tier · ~$0.33 / $0.71 per 1M tokens",
    suggestions: ["openai/gpt-oss-120b", "openai/gpt-oss-20b", "qwen/qwen3.8-27b"],
  },
  {
    id: "openai",
    label: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-5.4-mini",
    keyUrl: "https://platform.openai.com/api-keys",
    blurb: "If you already have a key. Reliable, cheap at this volume.",
    cost: "~$0.75 / $4.50 per 1M tokens",
    suggestions: ["gpt-5.4-mini", "gpt-5.4-nano"],
  },
  {
    id: "custom",
    label: "Custom endpoint",
    baseUrl: "",
    model: "",
    keyUrl: "",
    blurb: "Any OpenAI-compatible URL — Ollama, vLLM, LM Studio, your own proxy.",
    cost: "your infra",
    suggestions: ["qwen2.5:7b", "llama3.1:8b", "mistral-small"],
  },
]

/**
 * Models that no longer answer (or stop answering soon). Anything stored in a
 * user's browser from an older build is quietly upgraded on load.
 */
export const RETIRED_MODELS: Record<string, string> = {
  "gemini-2.5-flash": "gemini-3.5-flash-lite",
  "gemini-2.5-pro": "gemini-3.8-flash",
  "gemini-2.0-flash": "gemini-3.5-flash-lite",
  "google/gemini-2.5-flash": "google/gemini-3.5-flash-lite",
  "google/gemini-2.5-pro": "google/gemini-3.8-flash",
  "llama-3.3-70b-versatile": "openai/gpt-oss-120b",
  "llama-3.1-8b-instant": "openai/gpt-oss-20b",
  "gpt-4o-mini": "gpt-5.4-mini",
  "gpt-4o": "gpt-5.4-mini",
  "gpt-5-mini": "gpt-5.4-mini",
}

export function providerFor(id: ProviderId): ProviderDef {
  return PROVIDERS.find((p) => p.id === id) ?? PROVIDERS[0]
}

export function defaultConfig(): AiConfig {
  const gemini = PROVIDERS[0]
  return {
    provider: gemini.id,
    apiKey: "",
    model: gemini.model,
    includeNames: true,
  }
}

export const STORAGE_KEY = "owomida.ai.config.v1"
export const CACHE_KEY = "owomida.ai.cache.v1"
export const OVERRIDE_KEY = "owomida.ai.overrides.v1"

/** Storage names from before the December 2026 rename. */
export const LEGACY_KEYS: Record<string, string> = {
  "intimonie.ai.config.v1": STORAGE_KEY,
  "intimonie.ai.cache.v1": CACHE_KEY,
  "intimonie.ai.overrides.v1": OVERRIDE_KEY,
}
