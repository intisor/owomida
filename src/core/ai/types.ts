export type ProviderId = "gemini" | "openrouter" | "groq" | "openai" | "custom"

export interface AiConfig {
  provider: ProviderId
  apiKey: string
  model: string
  /** send counterparty names, or only aliases (Entity_01) */
  includeNames: boolean
  baseUrl?: string
}

export interface AiSuggestion {
  key: string
  category: string
  confidence: number
  reason?: string
  /** what the local dictionary had said before */
  previous: string
}

export interface AiInsight {
  title: string
  body: string
}

export interface AiResult {
  suggestions: AiSuggestion[]
  insights: AiInsight[]
  verdict: string
  model: string
  chunks: number
}

export interface AiPayload {
  period: string
  summary: {
    inflow: number
    outflow: number
    remaining: number
    topCategories: { label: string; share: number }[]
    lateNightShare: number
    microShare: number
  }
  entities: {
    id: string
    name: string
    bank: string
    txns: number
    total: number
    avgHour: number
    notes: string[]
    current: string
  }[]
}

export interface AiProgress {
  done: number
  total: number
  label: string
}
