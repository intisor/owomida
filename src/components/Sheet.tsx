import { useEffect, type ReactNode } from "react"
import { X } from "lucide-react"
import type { Txn } from "../core/types"
import { fmtN0, shortDate } from "../core/money"

export function Sheet({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string
  subtitle?: ReactNode
  onClose: () => void
  children: ReactNode
}) {
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener("keydown", onKey)
    }
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="rise relative z-10 flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-white/10 bg-panel shadow-2xl sm:rounded-3xl">
        <div className="flex items-start gap-3 border-b border-white/8 px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-[17px] font-semibold text-white">{title}</h2>
            {subtitle && <div className="mt-0.5 text-[12px] text-white/45">{subtitle}</div>}
          </div>
          <button
            onClick={onClose}
            className="ml-auto rounded-full p-2 text-white/50 transition hover:bg-white/10 hover:text-white"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
        <div className="no-scrollbar flex-1 overflow-y-auto overscroll-contain">
          {children}
        </div>
      </div>
    </div>
  )
}

export function TxnRow({ txn, privacy }: { txn: Txn; privacy: boolean }) {
  return (
    <div className="flex items-start gap-3 border-b border-white/5 px-5 py-3 last:border-0">
      <div className="min-w-0 flex-1">
        <div className="truncate text-[12.5px] text-white/85">{txn.description}</div>
        <div className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-white/35">
          <span>{shortDate(txn.date)}</span>
          {txn.time !== "00:00:00" && <span>· {txn.time}</span>}
          <span>· {txn.bank}</span>
        </div>
      </div>
      <div className="num shrink-0 text-right text-[12.5px] text-white/80">
        {privacy ? `${((txn.debit || txn.credit) / 100).toFixed(0)}` : fmtN0(txn.debit || txn.credit)}
      </div>
    </div>
  )
}
