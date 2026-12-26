<p align="center">
  <img src="./assets/hero-banner.svg" alt="Owomida — Visual Money Autopsy for Nigerian Bank Statements" width="100%" />
</p>

<p align="center">
  <a href="https://owomida.intitech.dev"><img src="https://img.shields.io/badge/Live-owomida.intitech.dev-09090b?style=flat-square&labelColor=09090b&color=22c55e" alt="Live" /></a>
  <img src="https://img.shields.io/badge/Math-Integer%20Kobo-09090b?style=flat-square&labelColor=09090b&color=27272a" alt="Integer Kobo" />
  <img src="https://img.shields.io/badge/PDF-On--Device%20Worker-09090b?style=flat-square&labelColor=09090b&color=27272a" alt="On-Device PDF" />
  <a href="https://intitech.dev/"><img src="https://img.shields.io/badge/Built%20by-INTITECH-09090b?style=flat-square&labelColor=09090b&color=27272a" alt="INTITECH" /></a>
</p>

# Owomida

A visual money autopsy for Nigerian bank statements. Drop the PDFs from every
account you own, and the app rebuilds the month as one vertical river of money
draining downwards — locally, with no sign-up and no upload.

**The shipped app lives in [`figma make/`](figma%20make).** That is what
`https://owomida.intitech.dev` builds and deploys; every change you want on the
site goes there. The `src/` at the repo root is the earlier hand-built prototype
kept for reference — it is not deployed.

```bash
cd "figma make"
npm install
npm run dev     # http://localhost:8443
npm run build
```

## CI/CD

Every push to `main` runs the golden-month test, type-checks, builds, and
deploys `figma make/dist` to Cloudflare Pages (`owomida`), which serves
`owomida.intitech.dev`. Pull requests build without deploying.

Two repository secrets drive the deploy step:

| Secret | Value |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | API token with **Cloudflare Pages: Edit** and **Account Settings: Read** |
| `CLOUDFLARE_ACCOUNT_ID` | `2fb98d66dd20d467c280a339b4081f11` |

Without them the workflow still verifies and builds, and skips the deploy.

## What it does

1. **Parses on the device.** `pdfjs-dist` reads the PDF in a worker; no byte
   ever leaves the tab. Password-protected statements prompt for the password in
   the UI and retry in place.
2. **Merges every bank.** OPay, GTBank and UBA have dedicated parsers; anything
   else falls back to a date-led table reader.
3. **Cancels self-transfers.** A debit on one bank and a credit on another are
   the same money. Matching is by 30-digit NIP session ref first, then by
   principal ±₦0.01 within a 15-minute window.
4. **Categories twice.** A Nigerian keyword dictionary first ("akara", "house
   commitment", "stamp duty"), then counterparty memory: if you paid the same
   person for food four times, the fifth blank narration is food too.
5. **Draws the river.** One row per slice, each pipe thinning as the pool
   empties, ending in "still yours".

All money is integer **kobo**. No floats touch a balance, ever.

## The AI layer (optional)

The dictionary handles most rows. What it cannot read is a bare transfer to a
person with no narration — "MOJISOLA YETUNDE OSUNKOYO ₦4,000" could be food,
family, transport or a debt. That is the only job the model gets.

Tap **AI** on the report header. The panel:

- groups every outflow into **entities** (one counterparty, all their payments),
- sends only what classification needs: name, number of payments, total, typical
  hour, short narration notes — never balances, account numbers or references,
- asks for strict JSON: one category key per entity, a confidence, a one-line
  reason, plus a verdict and up to three insights,
- shows the suggested changes for you to accept or reject one by one,
- caches results by a locally-hashed fingerprint, so a second run on the same
  month makes zero network calls.

You can also skip the key entirely: the "fix by hand" list lets you set a
category for each vague counterparty, and every payment to them follows.

### Which model

Checked against the vendors' docs on **10 December 2026**. Model IDs rotate
fast — Google retired Gemini 2.5 Flash on 1 December 2026 and now silently
reroutes it to `gemini-3.5-flash-lite` — so the panel has a free-text model field
with a datalist of current IDs, and `loadConfig()` upgrades any retired model
string it finds in a user's browser.

| Provider | Default model | Why |
| --- | --- | --- |
| **Google Gemini** | `gemini-3.5-flash-lite` | Free tier, $0.30 in / $2.50 out per 1M, and it is Google's own replacement for 2.5 Flash. Built for "simple data processing" — exactly this job. Step up to `gemini-3.6-flash` or `gemini-3.8-flash` if the lite model guesses badly. |
| **OpenRouter** | `google/gemini-3.5-flash-lite` | Most reliable from a browser — one key, any model, CORS-friendly. Same Gemini prices, no Google endpoint to be blocked on. |
| **Groq** | `openai/gpt-oss-120b` | Fastest, open-weight, free tier. (`llama-3.3-70b-versatile` moved to enterprise-only in 2026.) |
| **OpenAI** | `gpt-5.4-mini` | `gpt-5-mini` deprecates 11 Dec 2026. `gpt-5.4-nano` is cheaper still at $0.20 / $1.25. |
| **Custom** | any OpenAI-compatible URL | Ollama, vLLM, LM Studio, your own proxy. Fully offline if the model runs locally. |

Recommendation: ship with **Gemini 3.5 Flash-Lite** as the default and
**OpenRouter** as the fallback for networks where Google's endpoint is awkward.
Everything speaks the OpenAI chat-completions shape, so `src/core/ai/classify.ts`
is the only file that knows about HTTP — swapping a model is a dropdown, not a
refactor.

Keys live in `localStorage` on the user's device and are sent only to the
provider they chose. There is no backend to leak them from.

## Layout

```
src/
  core/
    types.ts        Txn, Statement, Analysis, Slice
    money.ts        kobo math + ₦ formatting
    pdf.ts          pdf.js worker, line reconstruction, password errors
    parsers/        opay.ts, gtbank.ts, uba.ts, shared.ts, index.ts
    categorize.ts   keyword dictionary + person memory + overrides
    entities.ts     counterparty grouping for the AI layer
    analyze.ts      reconciliation, slices, checks
    ai/             providers.ts, classify.ts, index.ts (orchestration + cache)
    share.ts        1080×1920 share card on canvas
    demo.ts         the baked-in Nov 2026 OPay + GTBank month
  components/       MoneyRiver, AiPanel, Sheet
  App.tsx
```

## Trust checks

The report ends with the arithmetic: parsed totals against the statement's own
summary, every GTBank row against its printed running balance, the cancelled
self-transfer pairs, and `opening + inflow − outflow = remaining`. If a parser
drifts, the check fails loudly instead of silently producing a nicer story.

Two rules keep single-file uploads honest:

- **OPay is a pass-through wallet.** It prints ₦0.00 opening and closing because
  every payment is funded by an internal "Withdrawal and Payment" credit out of
  OWealth or Spend & Save. Those mirror rows are dropped, and whatever the
  wallet spent beyond its real inflow is added to the opening as a draw on
  savings — otherwise a perfectly normal month closes below zero.
- **Money moved to a name that matches an account holder** is not spending. When
  both statements are present the NIP session id cancels the pair; when only one
  is uploaded, the debit stays in "still yours" as a balance you can still see.

## Verification

Two scripts at the project root keep the parsers honest:

```bash
npm run verify      # rebuilds the demo month and diffs it against src/month.json
npm run verify:pdf  # parses the real statements and prints totals + checks
```

`verify-pdf.ts` reads paths from the environment, so no statement ever lives in
the repo:

| Variable | Meaning |
| --- | --- |
| `OPAY_PDF`, `GTB_PDF` | statement paths (defaults point at `~/Downloads`) |
| `GTB_PDF_PASSWORD` | GTBank PDF password; the file is skipped without it |

Every row must balance before a check prints `ok`; a parser that drifts shows up
as `FAIL` with the offending rows instead of a prettier story.



---

Built by [INTITECH](https://intitech.dev/) · [github.com/intisor](https://github.com/intisor)
