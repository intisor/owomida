import { CATEGORIES } from "../categorize"
import type { Analysis } from "../types"
import type { AiConfig, AiInsight, AiPayload, AiResult, AiSuggestion } from "./types"
import { providerFor } from "./providers"
import type { EntitySummary } from "../entities"

export class AiError extends Error {
  hint?: string
  constructor(message: string, hint?: string) {
    super(message)
    this.name = "AiError"
    this.hint = hint
  }
}

export const AI_CATEGORY_KEYS = CATEGORIES.map((c) => c.key).concat("other")

const SYSTEM_PROMPT = `You are the transaction-classification engine inside Owomida, a Nigerian personal-finance app.

You receive anonymised entity summaries from bank statements: a counterparty, how many times money went to them, the total, the typical hour, free-text narration notes, and the category a local keyword dictionary guessed.

Re-classify every entity into exactly one of these keys:
- charges: bank fees — stamp duty, SMS/USSD charges, transfer fees, VAT, maintenance
- betting: sport betting (Bet9ja, SportyBet, 1xBet)
- subs: Spotify, Netflix, DSTV, streaming, app subscriptions
- school: school fees, Remita, class dues, handouts, exam fees, manuals
- housing: rent, house commitment, agent fees, moving, packing, hostel
- food: food, groceries, provisions, restaurants, snacks, drinks, market
- airtime: airtime and mobile data
- transport: ride-hailing, bus, fuel, tolls, flights
- clothing: clothes, tailoring, fabric, shoes, bags
- health: pharmacy, hospital, clinic, drugs
- bills: cooking gas, electricity, water, waste
- electronics: gadgets, phone accessories, chargers
- family: family support, gifts, black tax, weddings
- pos: POS cash-out or an agent withdrawal with no goods named
- people: a personal transfer with no signal of what it was for
- other: genuinely impossible to tell

Nigerian reading rules:
- "akara", "semo", "bole", "beans", "pepper", "onions", "pure water", "shawarma", "chowdeck", "eggroll" → food
- "house commitment fee", "packing" → housing
- "manual", "class dues", "handout" → school
- "4x4 box" → electronics; "round neck", "trouser" → clothing
- "two of you", "sorry it's late" → people (a favour or a debt repayment)
- an agent's business name with no goods → pos
- a recurring small repeat payment to the same person is usually food or transport, not people
- a credit labelled refund/reversal is not income, ignore credits

Also write:
- "verdict": one blunt sentence about this month, using only the numbers given.
- "insights": 1–3 items, each a short title and one sentence. Be specific, never generic.

Return STRICT JSON only, no markdown fences:
{"entities":[{"id":"e1","category":"food","confidence":0.93,"reason":"akara twice a week"}],"verdict":"...","insights":[{"title":"...","body":"..."}]}

Confidence is 0–1. Only use the keys above.`

export function buildPayload(
  analysis: Analysis,
  entities: EntitySummary[],
  includeNames: boolean,
): AiPayload {
  const naira = (kobo: number) => Math.round(kobo / 100)
  const period =
    analysis.statements.find((s) => s.periodStart)?.periodStart &&
    analysis.statements.find((s) => s.periodEnd)?.periodEnd
      ? `${analysis.statements.find((s) => s.periodStart)!.periodStart} to ${
          analysis.statements.find((s) => s.periodEnd)!.periodEnd
        }`
      : "statement period"

  return {
    period,
    summary: {
      inflow: naira(analysis.pool),
      outflow: naira(analysis.outflow),
      remaining: naira(analysis.remaining),
      topCategories: analysis.categories.slice(0, 5).map((c) => ({
        label: c.label,
        share: Number(c.pct.toFixed(1)),
      })),
      lateNightShare: Number(
        (analysis.outflow ? (analysis.lateNight.total / analysis.outflow) * 100 : 0).toFixed(1),
      ),
      microShare: Number(analysis.micro.pct.toFixed(1)),
    },
    entities: entities.map((entity) => ({
      id: entity.id,
      name: includeNames ? entity.name : `Entity ${entity.id.replace("e", "")}`,
      bank: entity.banks.join("/"),
      txns: entity.count,
      total: naira(entity.total),
      avgHour: entity.avgHour,
      notes: entity.notes,
      current: entity.current,
    })),
  }
}

function parseJson(text: string): unknown {
  const cleaned = text
    .replace(/^\s*```(?:json)?/i, "")
    .replace(/```\s*$/, "")
    .trim()
  try {
    return JSON.parse(cleaned)
  } catch {
    const start = cleaned.indexOf("{")
    const end = cleaned.lastIndexOf("}")
    if (start >= 0 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1))
    }
    throw new AiError("The model replied with something that is not JSON.")
  }
}

function failFor(status: number, body: string): AiError {
  if (status === 401 || status === 403)
    return new AiError("That API key was rejected.", "Check the key, or try a different provider.")
  if (status === 429)
    return new AiError("Rate limit hit.", "Wait a minute, or switch provider.")
  if (status === 402)
    return new AiError("The provider says this key has no credit.", "Top up or switch provider.")
  return new AiError(
    `Provider returned ${status}.`,
    body.slice(0, 180) || "Try again or switch provider.",
  )
}

export async function classifyEntities(
  config: AiConfig,
  payload: AiPayload,
  entities: EntitySummary[],
  signal?: AbortSignal,
): Promise<Omit<AiResult, "chunks">> {
  const provider = providerFor(config.provider)
  const baseUrl = (config.baseUrl?.trim() || provider.baseUrl).replace(/\/$/, "")
  const model = config.model.trim() || provider.model

  if (!baseUrl) throw new AiError("No endpoint configured for this provider.")
  if (!config.apiKey.trim()) throw new AiError("Add an API key first.")

  let response: Response
  try {
    // OpenAI's newer models reject `max_tokens` and `temperature`; every other
    // OpenAI-compatible endpoint is happiest with the classic pair.
    const tuning =
      config.provider === "openai"
        ? { max_completion_tokens: 2000 }
        : { max_tokens: 2000, temperature: 0.2 }

    response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey.trim()}`,
      },
      body: JSON.stringify({
        model,
        ...tuning,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          {
            role: "user",
            content:
              "Classify these entities and write the verdict/insights. JSON only.\n\n" +
              JSON.stringify(payload),
          },
        ],
      }),
      signal,
    })
  } catch (error) {
    if ((error as Error).name === "AbortError") throw error
    throw new AiError(
      "Could not reach the provider from this browser.",
      "This is usually CORS or an offline device. OpenRouter and Groq are the most browser-friendly.",
    )
  }

  if (!response.ok) {
    const body = await response.text().catch(() => "")
    throw failFor(response.status, body)
  }

  const data = (await response.json()) as {
    choices?: { message?: { content?: string } }[]
  }
  const content = data.choices?.[0]?.message?.content
  if (!content) throw new AiError("The provider returned an empty message.")

  const parsed = parseJson(content) as {
    entities?: { id?: string; category?: string; confidence?: number; reason?: string }[]
    verdict?: string
    insights?: { title?: string; body?: string }[]
  }

  const byId = new Map(entities.map((e) => [e.id, e]))
  const suggestions: AiSuggestion[] = []
  for (const item of parsed.entities ?? []) {
    if (!item?.id || !item.category) continue
    if (!AI_CATEGORY_KEYS.includes(item.category)) continue
    const entity = byId.get(item.id)
    if (!entity) continue
    suggestions.push({
      key: entity.key,
      category: item.category,
      confidence: Math.max(0, Math.min(1, Number(item.confidence ?? 0.7))),
      reason: item.reason,
      previous: entity.current,
    })
  }

  const insights: AiInsight[] = (parsed.insights ?? [])
    .filter((i) => i?.title && i?.body)
    .slice(0, 3)
    .map((i) => ({ title: String(i.title), body: String(i.body) }))

  return {
    suggestions,
    insights,
    verdict: typeof parsed.verdict === "string" ? parsed.verdict : "",
    model,
  }
}
