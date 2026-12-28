import { useCallback, useMemo, useRef, useState } from "react"
import {
  ArrowRight,
  Check,
  ChevronRight,
  Clock3,
  Download,
  FileText,
  Flame,
  Landmark,
  Loader2,
  Lock,
  Plus,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UploadCloud,
  Users,
  X,
} from "lucide-react"
import MoneyRiver from "./components/MoneyRiver"
import AiPanel from "./components/AiPanel"
import LayoutSampleDialog from "./components/LayoutSampleDialog"
import { Sheet, TxnRow } from "./components/Sheet"
import { buildDemo } from "./core/demo"
import { loadOverrides, saveOverrides } from "./core/ai"
import { PasswordRequiredError, readStatement } from "./core/parsers"
import { buildLayoutSample, type ScrubbedLayoutSample } from "./core/scrub"
import { analyze } from "./core/analyze"
import { fmtN, fmtN0, fmtPct, shortDate } from "./core/money"
import { downloadShareCard } from "./core/share"
import type { Analysis, Slice, Statement } from "./core/types"

type Lens = "category" | "time" | "people"

type Session =
  | { kind: "demo"; overrides: Record<string, string> }
  | { kind: "files"; statements: Statement[]; overrides: Record<string, string> }

interface PasswordPrompt {
  file: File
  error?: string
}

function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <span className="relative flex h-8 w-8 items-center justify-center rounded-[10px] bg-gradient-to-br from-mint to-ice text-[15px] font-black text-void">
        o
        <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-void ring-2 ring-mint" />
      </span>
      <span className={compact ? "text-[15px] font-semibold tracking-tight" : "text-[17px] font-semibold tracking-tight"}>
        Owo<span className="text-mint">mida</span>
      </span>
    </div>
  )
}

function DropZone({
  onFiles,
  busy,
  compact = false,
}: {
  onFiles: (files: File[]) => void
  busy: boolean
  compact?: boolean
}) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        const files = Array.from(e.dataTransfer.files).filter((f) =>
          f.name.toLowerCase().endsWith(".pdf"),
        )
        if (files.length) onFiles(files)
      }}
      className={`relative flex flex-col items-center justify-center rounded-3xl border-2 border-dashed px-6 text-center transition ${
        compact ? "py-8" : "py-14"
      } ${
        over
          ? "border-mint bg-mint/10"
          : "border-white/15 bg-white/[0.025] hover:border-white/30"
      }`}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.06] text-ice">
        {busy ? <Loader2 className="animate-spin" size={22} /> : <UploadCloud size={22} />}
      </div>
      <p className="mt-4 text-[15px] font-medium text-white">
        {busy ? "Reading your statements…" : "Drop your statement PDFs"}
      </p>
      <p className="mt-1 max-w-[260px] text-[12px] leading-relaxed text-white/45">
        OPay, GTBank and UBA today. Parsed on this device — PDFs are never
        uploaded. Unsupported bank? Send an anonymized layout sample.
      </p>
      <button
        onClick={() => input.current?.click()}
        disabled={busy}
        className="mt-5 rounded-full bg-white px-5 py-2 text-[13px] font-semibold text-void transition hover:bg-white/85 disabled:opacity-50"
      >
        Choose files
      </button>
      <input
        ref={input}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? [])
          if (files.length) onFiles(files)
          e.target.value = ""
        }}
      />
      <div className="mt-5 flex flex-wrap items-center justify-center gap-1.5">
        {["OPay", "GTBank", "UBA"].map((bank) => (
          <span
            key={bank}
            className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] font-medium text-white/55"
          >
            {bank}
          </span>
        ))}
        <span className="rounded-full border border-dashed border-white/15 px-2.5 py-1 text-[10px] text-white/40">
          any other bank → request layout
        </span>
      </div>
    </div>
  )
}

function Intro({
  onFiles,
  onDemo,
  busy,
}: {
  onFiles: (files: File[]) => void
  onDemo: () => void
  busy: boolean
}) {
  return (
    <div className="grain min-h-screen overflow-x-clip">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5">
        <Logo />
        <div className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[11px] text-white/55">
          <ShieldCheck size={13} className="text-mint" />
          Runs on your phone
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 pb-20">
        <div className="mt-4 grid items-center gap-10 lg:mt-10 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-ice/25 bg-ice/10 px-3 py-1 text-[11px] font-medium text-ice">
              <Sparkles size={12} /> No sign-up · no BVN · stays on device
            </span>
            <h1 className="mt-5 text-[44px] font-semibold leading-[0.95] tracking-[-0.035em] sm:text-[64px]">
              Where did the
              <br />
              <span className="text-ice">money</span> actually go?
            </h1>
            <p className="mt-5 max-w-md text-[14.5px] leading-relaxed text-white/55">
              Drop the PDFs from all your accounts. Owomida merges them into one
              timeline, cancels out transfers you made to yourself, and rebuilds the
              month as a single river of money draining downwards.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                onClick={onDemo}
                className="group inline-flex items-center gap-2 rounded-full bg-mint px-5 py-3 text-[13.5px] font-semibold text-void transition hover:bg-mint/90"
              >
                See a real month
                <ArrowRight
                  size={16}
                  className="transition group-hover:translate-x-0.5"
                />
              </button>
              <span className="text-[11.5px] text-white/35">
                Nov 2026 · OPay + GTBank · ₦237k
              </span>
            </div>

            <dl className="mt-10 grid grid-cols-3 gap-4 border-t border-white/10 pt-5">
              {[
                ["0", "PDFs leave your phone"],
                ["100%", "on-device parsing"],
                ["₦0", "cost to see your damage"],
              ].map(([value, label]) => (
                <div key={label}>
                  <dt className="num text-[19px] font-semibold text-white">{value}</dt>
                  <dd className="mt-0.5 text-[10.5px] uppercase tracking-wider text-white/35">
                    {label}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative">
            <div className="pointer-events-none absolute -inset-6 rounded-[40px] bg-ice/5 blur-2xl" />
            <div className="relative rounded-[28px] border border-white/10 bg-panel/80 p-4 backdrop-blur">
              <div className="mb-3 flex items-center justify-between px-1">
                <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/35">
                  Step 1 — drop the evidence
                </span>
                <Lock size={13} className="text-mint" />
              </div>
              <DropZone onFiles={onFiles} busy={busy} />
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2.5">
                <Smartphone size={14} className="shrink-0 text-ice" />
                <p className="text-[11px] leading-snug text-white/45">
                  <span className="text-white/75">Turn on airplane mode</span> and it
                  still works. That is the whole privacy pitch.
                </p>
              </div>
            </div>
          </div>
        </div>

        <section className="mt-16 grid gap-3 sm:grid-cols-3">
          {[
            {
              icon: Users,
              title: "Self-transfers cancelled",
              body: "₦35,000 leaving OPay at 6:05 and landing in GTBank at 6:05 is the same money. We match it by NIP reference so your income isn’t double-counted.",
            },
            {
              icon: Flame,
              title: "Death by a thousand cuts",
              body: "₦1,000 for akara never feels like spending. Your 60 smallest purchases do, once they’re stacked into one block.",
            },
            {
              icon: Landmark,
              title: "Bank charges exposed",
              body: "Stamp duty, SMS alerts, transfer fees and VAT, totalled into one line you can actually be annoyed about.",
            },
          ].map((item) => (
            <article
              key={item.title}
              className="rounded-2xl border border-white/8 bg-white/[0.025] p-4"
            >
              <item.icon size={17} className="text-ice" />
              <h3 className="mt-3 text-[13.5px] font-semibold text-white">
                {item.title}
              </h3>
              <p className="mt-1.5 text-[12px] leading-relaxed text-white/45">
                {item.body}
              </p>
            </article>
          ))}
        </section>
      </main>

      <footer className="mx-auto max-w-5xl px-5 pb-10 text-[11px] text-white/25">
        Owomida · your statement never leaves this device.
      </footer>
    </div>
  )
}

function LensTabs({
  lens,
  setLens,
}: {
  lens: Lens
  setLens: (lens: Lens) => void
}) {
  const options: { key: Lens; label: string }[] = [
    { key: "category", label: "By category" },
    { key: "time", label: "By hour" },
    { key: "people", label: "By person" },
  ]
  return (
    <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-full border border-white/10 bg-white/[0.03] p-1">
      {options.map((option) => (
        <button
          key={option.key}
          onClick={() => setLens(option.key)}
          className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12px] font-medium transition ${
            lens === option.key
              ? "bg-white text-void"
              : "text-white/50 hover:text-white/80"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

function InsightCard({
  icon: Icon,
  label,
  value,
  detail,
  tone = "default",
  onClick,
}: {
  icon: typeof Flame
  label: string
  value: string
  detail: string
  tone?: "default" | "danger" | "mint"
  onClick?: () => void
}) {
  const toneClass =
    tone === "danger"
      ? "border-ember/25 bg-ember/[0.07]"
      : tone === "mint"
        ? "border-mint/25 bg-mint/[0.06]"
        : "border-white/8 bg-white/[0.025]"
  const iconClass =
    tone === "danger" ? "text-ember" : tone === "mint" ? "text-mint" : "text-ice"
  return (
    <button
      onClick={onClick}
      disabled={!onClick}
      className={`rounded-2xl border p-4 text-left transition ${toneClass} ${
        onClick ? "hover:border-white/25" : ""
      }`}
    >
      <div className="flex items-center gap-2">
        <Icon size={15} className={iconClass} />
        <span className="text-[10px] font-semibold uppercase tracking-[0.13em] text-white/40">
          {label}
        </span>
      </div>
      <div className="num mt-2.5 text-[21px] font-semibold leading-none text-white">
        {value}
      </div>
      <p className="mt-2 text-[11.5px] leading-relaxed text-white/45">{detail}</p>
    </button>
  )
}

function Report({
  analysis,
  onReset,
  onAddMore,
  onOpenAi,
  aiNote,
  busy,
}: {
  analysis: Analysis
  onReset: () => void
  onAddMore: (files: File[]) => void
  onOpenAi: () => void
  aiNote: { verdict: string; insights: { title: string; body: string }[] } | null
  busy: boolean
}) {
  const [privacy, setPrivacy] = useState(false)
  const [lens, setLens] = useState<Lens>("category")
  const [detail, setDetail] = useState<Slice | null>(null)
  const [adding, setAdding] = useState(false)

  const rows = useMemo(() => {
    if (lens === "category") return analysis.categories
    if (lens === "time") return analysis.timeBuckets
    const top = analysis.people.slice(0, 8)
    const taken = new Set(top.flatMap((p) => p.txns.map((t) => t.id)))
    const restTxns = analysis.outflows.filter((t) => !taken.has(t.id))
    const restTotal = restTxns.reduce((s, t) => s + t.debit, 0)
    const list = [...top]
    if (restTotal > 0) {
      list.push({
        key: "rest",
        label: "Everyone else",
        total: restTotal,
        count: restTxns.length,
        pct: analysis.outflow ? (restTotal / analysis.outflow) * 100 : 0,
        color: "#64748b",
        txns: restTxns,
      })
    }
    return list.sort((a, b) => b.total - a.total)
  }, [analysis, lens])

  const start = analysis.statements.find((s) => s.periodStart)?.periodStart
  const end = analysis.statements.find((s) => s.periodEnd)?.periodEnd
  const topCategory = analysis.categories[0]

  const m = (kobo: number, base = analysis.pool) =>
    privacy ? fmtPct(base ? (kobo / base) * 100 : 0) : fmtN0(kobo)

  const verdict = (() => {
    if (!topCategory) return "Not enough transactions to judge you yet."
    if (analysis.remaining <= 0)
      return `${topCategory.label} took the biggest bite. You ended the period below zero — everything else is commentary.`
    if (analysis.micro.pct >= 40)
      return `${topCategory.label} was the biggest pipe, but ${analysis.micro.count} tiny purchases quietly took ${fmtPct(analysis.micro.pct, 0)} of everything you spent.`
    return `${topCategory.label} took the biggest bite at ${fmtPct(topCategory.pct)}. The rest is mostly small, repeated, painless debits.`
  })()

  return (
    <div className="min-h-screen pb-24">
      <header className="sticky top-0 z-30 border-b border-white/8 bg-void/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <button onClick={onReset} aria-label="Start over">
            <Logo compact />
          </button>

          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={onOpenAi}
              className="inline-flex items-center gap-1 rounded-full border border-ice/30 bg-ice/10 px-3 py-1.5 text-[11.5px] font-semibold text-ice transition hover:bg-ice/20"
              title="Let an LLM refine the categories"
            >
              <Sparkles size={12} /> AI
            </button>
            <button
              onClick={() => setPrivacy((p) => !p)}
              className={`rounded-full border px-3 py-1.5 text-[11.5px] font-semibold transition ${
                privacy
                  ? "border-mint/40 bg-mint/10 text-mint"
                  : "border-white/12 bg-white/[0.04] text-white/65"
              }`}
              title="Blur naira amounts for screenshots"
            >
              {privacy ? "% share mode" : "₦ exact"}
            </button>
            <button
              onClick={() => downloadShareCard(analysis, privacy)}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-[11.5px] font-semibold text-void transition hover:bg-white/85"
            >
              <Download size={13} /> Export
            </button>
          </div>
        </div>

        <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 pb-3">
          <LensTabs lens={lens} setLens={setLens} />
          <button
            onClick={() => setAdding(true)}
            className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full border border-white/12 px-2.5 py-1.5 text-[11px] text-white/55 transition hover:text-white"
          >
            <Plus size={12} /> Add
          </button>
        </div>
      </header>

      {adding && (
        <div className="mx-auto max-w-3xl px-4 pt-4">
          <DropZone onFiles={onAddMore} busy={busy} compact />
          <button
            onClick={() => setAdding(false)}
            className="mx-auto mt-2 block text-[11px] text-white/35"
          >
            cancel
          </button>
        </div>
      )}

      <main className="mx-auto max-w-3xl px-4 pt-5">
        <div className="flex flex-wrap items-center gap-1.5">
          {analysis.statements.map((s) => (
            <span
              key={s.id}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10.5px] text-white/60"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-mint" />
              {s.bank}
              <span className="text-white/25">
                {s.transactions.length} rows
              </span>
            </span>
          ))}
          {start && end && (
            <span className="text-[10.5px] text-white/30">
              {shortDate(start)} — {shortDate(end)}
            </span>
          )}
        </div>

        <h1 className="mt-4 text-[27px] font-semibold leading-tight tracking-[-0.02em]">
          Your money, draining in order.
        </h1>
        <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-white/45">
          {verdict}
        </p>

        {aiNote && (
          <div className="mt-3 rounded-2xl border border-ice/25 bg-ice/[0.07] px-4 py-3">
            <div className="flex items-center gap-1.5 text-[9.5px] font-semibold uppercase tracking-[0.15em] text-ice/70">
              <Sparkles size={11} /> AI read
            </div>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-white/80">
              {aiNote.verdict}
            </p>
            {aiNote.insights.length > 0 && (
              <div className="mt-2.5 space-y-1.5 border-t border-white/10 pt-2.5">
                {aiNote.insights.map((insight) => (
                  <div key={insight.title} className="text-[11px] leading-relaxed">
                    <span className="font-semibold text-white/70">{insight.title} — </span>
                    <span className="text-white/45">{insight.body}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="mt-5 flex gap-2">
          <div className="flex-1 rounded-2xl border border-white/8 bg-white/[0.025] px-3.5 py-3">
            <div className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-white/35">
              Came in
            </div>
            <div className="num mt-1 text-[15px] font-semibold text-ice">
              {m(analysis.pool)}
            </div>
          </div>
          <div className="flex-1 rounded-2xl border border-white/8 bg-white/[0.025] px-3.5 py-3">
            <div className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-white/35">
              Left
            </div>
            <div className="num mt-1 text-[15px] font-semibold text-ember">
              {m(analysis.outflow)}
            </div>
          </div>
          <div className="flex-1 rounded-2xl border border-mint/20 bg-mint/[0.06] px-3.5 py-3">
            <div className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-mint/70">
              Still yours
            </div>
            <div className="num mt-1 text-[15px] font-semibold text-mint">
              {m(analysis.remaining)}
            </div>
          </div>
        </div>

        <section className="mt-7">
          <MoneyRiver
            rows={rows}
            pool={analysis.pool}
            remaining={analysis.remaining}
            residual={analysis.residual}
            privacy={privacy}
            onSelect={setDetail}
          />
          <p className="mt-2 text-center text-[10.5px] text-white/25">
            Tap any pipe to open the transactions behind it.
          </p>
        </section>

        <section className="mt-9">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/35">
            What the numbers say about you
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <InsightCard
              icon={Flame}
              label="Tiny purchases"
              value={`${analysis.micro.count}`}
              detail={`Under ₦5,000 each, and together ${fmtN0(analysis.micro.total)} — ${fmtPct(analysis.micro.pct, 0)} of everything you spent.`}
              tone={analysis.micro.pct >= 40 ? "danger" : "default"}
            />
            <InsightCard
              icon={Clock3}
              label="Late-night spend"
              value={m(analysis.lateNight.total)}
              detail={`${analysis.lateNight.count} debits between 9pm and 4am. Nothing good is happening at that hour.`}
              tone={analysis.lateNight.count > 5 ? "danger" : "default"}
            />
            <InsightCard
              icon={Landmark}
              label="Bank robbery"
              value={m(analysis.charges)}
              detail="Stamp duty, SMS alerts, transfer fees and VAT — money that bought you nothing."
            />
            <InsightCard
              icon={Users}
              label="Self-transfers cancelled"
              value={m(analysis.selfTransfer.total)}
              detail={
                analysis.selfTransfer.count
                  ? `${analysis.selfTransfer.count} pair(s) of debits and credits were the same money moving between your own accounts.`
                  : "None found in these statements."
              }
              tone="mint"
            />
          </div>
        </section>

        {analysis.people.length > 0 && (
          <section className="mt-8">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/35">
              Where your money actually lives
            </h2>
            <div className="mt-3 overflow-hidden rounded-2xl border border-white/8">
              {analysis.people.slice(0, 5).map((person, index) => (
                <button
                  key={person.key}
                  onClick={() => setDetail(person)}
                  className="flex w-full items-center gap-3 border-b border-white/5 bg-white/[0.02] px-3.5 py-2.5 text-left last:border-0 hover:bg-white/[0.05]"
                >
                  <span className="num w-4 text-[10px] text-white/25">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] text-white/85">
                      {person.label}
                    </span>
                    <span className="text-[10px] text-white/35">
                      {person.count} payment{person.count === 1 ? "" : "s"} ·{" "}
                      {fmtPct(person.pct)} of spend
                    </span>
                  </span>
                  <span className="num text-[12.5px] text-white/75">
                    {m(person.total)}
                  </span>
                  <ChevronRight size={14} className="text-white/20" />
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="mt-8">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/35">
            Trust checks
          </h2>
          <div className="mt-3 space-y-2">
            {analysis.checks.map((check) => (
              <div
                key={check.label}
                className="flex items-start gap-3 rounded-xl border border-white/8 bg-white/[0.02] px-3.5 py-2.5"
              >
                <span
                  className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                    check.ok ? "bg-mint/20 text-mint" : "bg-amber/20 text-amber"
                  }`}
                >
                  {check.ok ? <Check size={10} /> : <X size={10} />}
                </span>
                <div>
                  <div className="text-[11.5px] font-medium text-white/80">
                    {check.label}
                  </div>
                  <div className="text-[11px] leading-relaxed text-white/40">
                    {check.detail}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[10.5px] leading-relaxed text-white/25">
            Parsed entirely in this tab. No file, row or account number was sent
            anywhere.
          </p>
        </section>

        <div className="mt-9 flex items-center justify-between gap-3 rounded-2xl border border-white/8 bg-white/[0.02] px-4 py-3">
          <div>
            <div className="text-[12px] font-medium text-white/80">
              Face another month?
            </div>
            <div className="text-[10.5px] text-white/35">
              Drop last month’s PDFs and compare.
            </div>
          </div>
          <button
            onClick={onReset}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/12 px-3 py-1.5 text-[11.5px] font-medium text-white/70 hover:text-white"
          >
            <RotateCcw size={12} /> Start over
          </button>
        </div>
      </main>

      {detail && (
        <Sheet
          title={detail.label}
          subtitle={
            <>
              {fmtN(detail.total)} · {fmtPct(detail.pct)} of spend · {detail.count}{" "}
              transaction{detail.count === 1 ? "" : "s"}
            </>
          }
          onClose={() => setDetail(null)}
        >
          {[...detail.txns]
            .sort((a, b) => b.debit - a.debit)
            .map((txn) => (
              <TxnRow key={txn.id} txn={txn} privacy={privacy} />
            ))}
        </Sheet>
      )}
    </div>
  )
}

function PasswordDialog({
  prompt,
  onSubmit,
  onCancel,
}: {
  prompt: PasswordPrompt
  onSubmit: (password: string) => void
  onCancel: () => void
}) {
  const [value, setValue] = useState("")
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-5">
      <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={onCancel} />
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (value.trim()) onSubmit(value.trim())
        }}
        className="rise relative z-10 w-full max-w-sm rounded-3xl border border-white/10 bg-panel p-5"
      >
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.06] text-ice">
          <Lock size={18} />
        </div>
        <h2 className="mt-3 text-[16px] font-semibold text-white">
          This PDF is locked
        </h2>
        <p className="mt-1 truncate text-[11.5px] text-white/40">{prompt.file.name}</p>
        <p className="mt-3 text-[12px] leading-relaxed text-white/55">
          Nigerian banks password-protect statements. Type the password you use for
          the file — it is checked on this device only.
        </p>
        <input
          autoFocus
          type="password"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Statement password"
          className="mt-4 w-full rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2.5 text-[13px] text-white outline-none placeholder:text-white/25 focus:border-ice/50"
        />
        {prompt.error && (
          <p className="mt-2 text-[11px] text-ember">{prompt.error}</p>
        )}
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 rounded-xl border border-white/10 py-2.5 text-[12.5px] text-white/60"
          >
            Skip file
          </button>
          <button
            type="submit"
            className="flex-1 rounded-xl bg-white py-2.5 text-[12.5px] font-semibold text-void"
          >
            Unlock
          </button>
        </div>
      </form>
    </div>
  )
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<string | null>(null)
  const [prompt, setPrompt] = useState<
    (PasswordPrompt & { resolve: (v: string) => void; reject: () => void }) | null
  >(null)
  const [layoutPrompt, setLayoutPrompt] = useState<{
    fileName: string
    reason: string
    sample: ScrubbedLayoutSample
  } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [aiOpen, setAiOpen] = useState(false)
  const [aiNote, setAiNote] = useState<{
    verdict: string
    insights: { title: string; body: string }[]
  } | null>(null)

  /**
   * The analysis is derived, never stored: change an override, add a file, or
   * switch sessions and every number downstream recomputes from scratch.
   */
  const analysis = useMemo(() => {
    if (!session) return null
    return session.kind === "demo"
      ? buildDemo(session.overrides)
      : analyze(session.statements, { overrides: session.overrides })
  }, [session])

  const askPassword = useCallback(
    (file: File, failed: boolean) =>
      new Promise<string>((resolve, reject) => {
        setPrompt({
          file,
          error: failed ? "That password didn’t open the file. Try again." : undefined,
          resolve,
          reject,
        })
      }),
    [],
  )

  const ingest = useCallback(
    async (files: File[], existing: Statement[] = []) => {
      setBusy(true)
      setError(null)
      const statements = [...existing]
      const failures: string[] = []

      for (const file of files) {
        setProgress(file.name)
        let password: string | undefined
        let unlocked = false

        for (let attempt = 0; attempt < 4 && !unlocked; attempt++) {
          try {
            const { statement, pdf } = await readStatement(file, password)
            if (statement.transactions.length === 0) {
              setLayoutPrompt({
                fileName: file.name,
                reason: "zero_transactions",
                sample: buildLayoutSample(pdf.lines),
              })
            } else {
              statements.push(statement)
            }
            unlocked = true
          } catch (err) {
            if (err instanceof PasswordRequiredError) {
              try {
                password = await askPassword(file, Boolean(password))
              } catch {
                failures.push(`${file.name} was skipped.`)
                break
              }
            } else {
              failures.push(
                `${file.name}: ${(err as Error).message || "could not be read"}`,
              )
              break
            }
          }
        }

        setPrompt(null)
      }

      setProgress(null)
      setBusy(false)

      if (statements.length) {
        setAiNote(null)
        setSession({
          kind: "files",
          statements,
          overrides: loadOverrides(),
        })
      }
      if (failures.length) setError(failures.join(" · "))
    },
    [askPassword],
  )

  const addMore = useCallback(
    (files: File[]) => {
      const existing = session?.kind === "files" ? session.statements : []
      void ingest(files, existing)
    },
    [session, ingest],
  )

  const startDemo = useCallback(() => {
    setAiNote(null)
    setSession({ kind: "demo", overrides: loadOverrides() })
  }, [])

  const applyOverrides = useCallback((next: Record<string, string>) => {
    saveOverrides(next)
    setSession((prev) => (prev ? { ...prev, overrides: next } : prev))
  }, [])

  const view = analysis ? (
    <Report
      analysis={analysis}
      onReset={() => {
        setSession(null)
        setAiNote(null)
      }}
      onAddMore={addMore}
      onOpenAi={() => setAiOpen(true)}
      aiNote={aiNote}
      busy={busy}
    />
  ) : (
    <Intro onFiles={(f) => void ingest(f)} onDemo={startDemo} busy={busy} />
  )

  return (
    <>
      {view}

      {analysis && aiOpen && (
        <AiPanel
          analysis={analysis}
          onApply={applyOverrides}
          onResult={(result) => {
            if (result.verdict || result.insights.length) {
              setAiNote({ verdict: result.verdict, insights: result.insights })
            }
          }}
          onClose={() => setAiOpen(false)}
        />
      )}

      {prompt && (
        <PasswordDialog
          prompt={prompt}
          onSubmit={(value) => {
            prompt.resolve(value)
            setPrompt(null)
          }}
          onCancel={() => {
            prompt.reject()
            setPrompt(null)
          }}
        />
      )}

      {layoutPrompt && (
        <LayoutSampleDialog
          fileName={layoutPrompt.fileName}
          reason={layoutPrompt.reason}
          sample={layoutPrompt.sample}
          onClose={() => setLayoutPrompt(null)}
        />
      )}

      {progress && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-void/80 backdrop-blur">
          <div className="w-full max-w-xs rounded-2xl border border-white/10 bg-panel px-5 py-6 text-center">
            <Loader2 className="mx-auto animate-spin text-ice" size={22} />
            <p className="mt-3 text-[13px] font-medium">Reading statement…</p>
            <p className="mt-1 truncate text-[11px] text-white/40">{progress}</p>
            <p className="mt-3 text-[10.5px] text-white/25">
              Parsing locally. Your PDF stays on this device.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="fixed inset-x-3 bottom-3 z-40 flex items-start gap-2 rounded-xl border border-ember/30 bg-ember/10 px-3 py-2.5 text-[11.5px] text-ember backdrop-blur">
          <span className="flex-1">{error}</span>
          <button onClick={() => setError(null)}>
            <X size={14} />
          </button>
        </div>
      )}
    </>
  )
}

