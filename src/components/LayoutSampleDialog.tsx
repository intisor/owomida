import { useState } from "react"
import { Check, Copy, ShieldCheck, X } from "lucide-react"
import type { ScrubbedLayoutSample } from "../core/scrub"

interface Props {
  fileName: string
  reason: string
  sample: ScrubbedLayoutSample
  onClose: () => void
}

const ENDPOINT =
  (import.meta.env.VITE_LAYOUT_SAMPLE_ENDPOINT as string | undefined) ||
  "https://owomida-layouts.intitech.dev/v1/layout-sample"
const QUEUE_KEY = "owomida_layout_samples"

function saveLocalSample(payload: Record<string, unknown>) {
  try {
    const raw = localStorage.getItem(QUEUE_KEY)
    const list = raw ? (JSON.parse(raw) as unknown[]) : []
    list.push(payload)
    localStorage.setItem(QUEUE_KEY, JSON.stringify(list.slice(-20)))
  } catch {
    // ignore storage quota errors
  }
}

export default function LayoutSampleDialog({
  fileName,
  reason,
  sample,
  onClose,
}: Props) {
  const [bankName, setBankName] = useState(
    sample.bankGuess === "Unknown" ? "" : sample.bankGuess,
  )
  const [contact, setContact] = useState("")
  const [copied, setCopied] = useState(false)
  const [sending, setSending] = useState(false)
  const [status, setStatus] = useState<"idle" | "sent" | "queued" | "error">("idle")
  const [statusNote, setStatusNote] = useState("")

  const labelBank = bankName.trim() || "your bank"

  const buildPayload = () => ({
    bank: bankName.trim() || "Unknown",
    contact: contact.trim() || null,
    reason,
    lineCount: sample.lineCount,
    maskedCount: sample.maskedCount,
    layoutSample: sample.sampleText,
    createdAt: new Date().toISOString(),
  })

  async function handleCopy() {
    const text = `Bank: ${labelBank}\n${sample.sampleText}`
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      setStatusNote("Could not copy automatically — select the text above.")
    }
  }

  async function handleSend() {
    setSending(true)
    setStatusNote("")
    const payload = buildPayload()

    if (ENDPOINT) {
      try {
        const res = await fetch(ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })
        if (res.ok) {
          setStatus("sent")
          setStatusNote(
            contact.trim()
              ? `Sent. We'll ping you once ${labelBank} is supported.`
              : `Sent. Thanks for helping us add ${labelBank}.`,
          )
          setSending(false)
          return
        }
      } catch {
        // fall through to local save + clear message
      }
    }

    saveLocalSample(payload)
    setStatus("queued")
    setStatusNote(
      "Saved locally. Copy the preview above and share it on WhatsApp or email abdulawwalintisor777@gmail.com to fast-track support.",
    )
    setSending(false)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-void/80 p-4 backdrop-blur">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-panel p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[10.5px] font-medium uppercase tracking-wider text-mint">
              <ShieldCheck size={13} /> Zero-PII layout sample
            </p>
            <h2 className="mt-1.5 text-[16px] font-semibold leading-snug text-white">
              {labelBank === "your bank"
                ? "Your bank's PDF layout beat our parser"
                : `${labelBank}'s PDF layout beat our parser`}
            </h2>
            <p className="mt-1 text-[12px] leading-relaxed text-white/50">
              Want to send an anonymized {sample.lineCount}-line layout sample so we
              can fix it? Your PDF, name, account number, and real balances never leave
              this device.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-white/40 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        <p className="mt-2 truncate text-[10.5px] text-white/30">
          {fileName} · {sample.maskedCount} sensitive value
          {sample.maskedCount === 1 ? "" : "s"} masked automatically
        </p>

        <div className="mt-3">
          <div className="mb-1 flex items-center justify-between">
            <span className="text-[10.5px] font-medium uppercase tracking-wider text-white/40">
              Exact payload preview
            </span>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1 text-[10.5px] text-ice hover:underline"
            >
              {copied ? <Check size={11} /> : <Copy size={11} />}
              {copied ? "Copied" : "Copy sample"}
            </button>
          </div>
          <pre className="max-h-40 overflow-auto rounded-lg border border-white/10 bg-void/70 p-2.5 font-mono text-[10px] leading-relaxed text-white/75 whitespace-pre-wrap break-words">
            {sample.sampleText || "(No readable text extracted from this PDF.)"}
          </pre>
        </div>

        <div className="mt-3 grid gap-2.5">
          <input
            type="text"
            value={bankName}
            onChange={(e) => setBankName(e.target.value)}
            placeholder="Bank name (e.g. Zenith, Access, Kuda, Moniepoint)"
            className="w-full rounded-lg border border-white/10 bg-void/60 px-3 py-2 text-[12px] text-white placeholder:text-white/30 focus:border-ice/50 focus:outline-none"
          />
          <input
            type="text"
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder={`Email or WhatsApp (optional) — ping me when ${labelBank} works`}
            className="w-full rounded-lg border border-white/10 bg-void/60 px-3 py-2 text-[12px] text-white placeholder:text-white/30 focus:border-ice/50 focus:outline-none"
          />
        </div>

        {statusNote && (
          <p className="mt-3 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-[11px] leading-relaxed text-white/70">
            {statusNote}
          </p>
        )}

        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/10 px-3.5 py-2 text-[12px] text-white/60 hover:text-white"
          >
            {status === "sent" || status === "queued" ? "Done" : "Not now"}
          </button>
          {status === "idle" || status === "error" ? (
            <button
              type="button"
              disabled={sending || !sample.sampleText}
              onClick={() => void handleSend()}
              className="rounded-lg bg-mint px-4 py-2 text-[12px] font-semibold text-void transition hover:bg-mint/90 disabled:opacity-40"
            >
              {sending ? "Sending…" : "Send anonymized sample"}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  )
}
