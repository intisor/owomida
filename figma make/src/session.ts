import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { analyze } from "./core/analyze"
import { buildDemo } from "./core/demo"
import { PasswordRequiredError, readStatement } from "./core/parsers"
import { toMonthView, type MonthView } from "./core/monthView"
import {
  buildManualStatement,
  createManualTxn,
  loadTrackerState,
  saveTrackerState,
  type TrackerState,
} from "./core/tracker"
import {
  entityList,
  isConfigured,
  loadConfig,
  loadOverrides,
  mergeOverrides,
  runAiPass,
  saveConfig,
  saveOverrides,
} from "./core/ai"
import type { AiConfig, AiProgress, AiResult } from "./core/ai/types"
import type { Analysis, Kobo, Statement } from "./core/types"

export interface IngestState {
  fileName: string
  index: number
  total: number
}

export interface PasswordRequest {
  fileName: string
  wrong: boolean
}

function statementKey(statement: Statement): string {
  return [
    statement.bank,
    statement.accountNumber,
    statement.periodStart ?? "",
    statement.periodEnd ?? "",
  ].join("|")
}

/** Dropping the same PDF twice must not double the month. */
function dedupe(statements: Statement[]): Statement[] {
  const seen = new Set<string>()
  return statements.filter((statement) => {
    const key = statementKey(statement)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export function useOwomida() {
  const [statements, setStatements] = useState<Statement[] | null>(null)
  const [overrides, setOverrides] = useState<Record<string, string>>(() => loadOverrides())
  const [ingest, setIngest] = useState<IngestState | null>(null)
  const [ingestCount, setIngestCount] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [password, setPassword] = useState<PasswordRequest | null>(null)

  const queueRef = useRef<File[]>([])
  const doneRef = useRef<Statement[]>([])
  const passwordsRef = useRef<Record<string, string>>({})

  const [aiConfig, setAiConfigState] = useState<AiConfig>(() => loadConfig())
  const [aiOpen, setAiOpen] = useState(false)
  const [aiRunning, setAiRunning] = useState(false)
  const [aiProgress, setAiProgress] = useState<AiProgress | null>(null)
  const [aiResult, setAiResult] = useState<AiResult | null>(null)
  const [aiError, setAiError] = useState<string | null>(null)
  const [aiVerdict, setAiVerdict] = useState<string | null>(null)
  const [tracker, setTracker] = useState<TrackerState>(() => loadTrackerState())
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    saveTrackerState(tracker)
  }, [tracker])

  const manualStatement = useMemo(
    () => buildManualStatement(tracker.manualTxns),
    [tracker.manualTxns],
  )

  const analysis = useMemo<Analysis>(() => {
    const extras = manualStatement ? [manualStatement] : []
    return statements
      ? analyze([...statements, ...extras], { overrides })
      : buildDemo(overrides, extras)
  }, [statements, overrides, manualStatement])

  const addManual = useCallback(
    (entry: {
      kind: "expense" | "income"
      amountNaira: number
      description: string
      category: string
    }) => {
      const txn = createManualTxn(entry)
      setTracker((prev) => ({
        ...prev,
        manualTxns: [txn, ...prev.manualTxns],
      }))
    },
    [],
  )

  const deleteManual = useCallback((id: string) => {
    setTracker((prev) => ({
      ...prev,
      manualTxns: prev.manualTxns.filter((t) => t.id !== id),
    }))
  }, [])

  const setBudget = useCallback((category: string, amountKobo: Kobo) => {
    setTracker((prev) => {
      const next = { ...prev.budgets }
      if (amountKobo <= 0) delete next[category]
      else next[category] = amountKobo
      return { ...prev, budgets: next }
    })
  }, [])

  const month = useMemo<MonthView>(() => {
    const base = toMonthView(analysis)
    return aiVerdict
      ? { ...base, verdict: { ...base.verdict, sentence: aiVerdict } }
      : base
  }, [analysis, aiVerdict])

  const entityCount = useMemo(() => entityList(analysis).length, [analysis])

  /**
   * Read the queue one file at a time. A password-protected PDF pauses the run
   * and leaves the remaining files in the ref, so unlocking resumes exactly
   * where it stopped instead of starting the batch over.
   */
  const pump = useCallback(async () => {
    const queue = queueRef.current
    const total = doneRef.current.length + queue.length

    while (queue.length > 0) {
      const file = queue[0]
      setIngest({ fileName: file.name, index: doneRef.current.length, total })
      try {
        const { statement } = await readStatement(file, passwordsRef.current[file.name])
        doneRef.current.push(statement)
        queue.shift()
      } catch (caught) {
        if (caught instanceof PasswordRequiredError) {
          setPassword({ fileName: file.name, wrong: caught.wrongPassword })
          setIngest(null)
          return
        }
        queue.shift()
        setError(`${file.name}: ${(caught as Error).message || "could not be read."}`)
      }
    }

    const parsed = doneRef.current
    queueRef.current = []
    doneRef.current = []
    setIngest(null)

    if (parsed.length > 0) {
      setStatements((previous) => dedupe([...(previous ?? []), ...parsed]))
      setIngestCount((count) => count + 1)
    }
  }, [])

  const ingestFiles = useCallback(
    (files: File[]) => {
      const pdfs = files.filter((file) => /\.pdf$/i.test(file.name))
      if (pdfs.length === 0) {
        setError("That is not a PDF. Drop the statement the bank emailed you.")
        return
      }
      queueRef.current = [...pdfs]
      doneRef.current = []
      passwordsRef.current = {}
      setError(null)
      setPassword(null)
      setIngest({ fileName: pdfs[0].name, index: 0, total: pdfs.length })
      void pump()
    },
    [pump],
  )

  const submitPassword = useCallback(
    (value: string) => {
      if (!password) return
      passwordsRef.current = {
        ...passwordsRef.current,
        [password.fileName]: value,
      }
      setPassword(null)
      void pump()
    },
    [password, pump],
  )

  const cancelIngest = useCallback(() => {
    queueRef.current = []
    doneRef.current = []
    setIngest(null)
    setPassword(null)
  }, [])

  /** "Skip this file": drop the locked PDF and keep reading the rest. */
  const skipLockedFile = useCallback(() => {
    const [skipped] = queueRef.current
    queueRef.current = queueRef.current.slice(1)
    setPassword(null)
    if (skipped) {
      setError(`${skipped.name} is locked, so it was skipped.`)
    }
    if (queueRef.current.length > 0) void pump()
    else if (doneRef.current.length > 0) void pump()
  }, [pump])

  const resetToDemo = useCallback(() => {
    setStatements(null)
    setAiVerdict(null)
    setError(null)
  }, [])

  const setAiConfig = useCallback((next: AiConfig) => {
    setAiConfigState(next)
    saveConfig(next)
  }, [])

  const runAi = useCallback(async () => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setAiRunning(true)
    setAiError(null)
    setAiResult(null)
    try {
      const result = await runAiPass(analysis, aiConfig, setAiProgress, controller.signal)
      setAiResult(result)
    } catch (caught) {
      if ((caught as Error).name === "AbortError") {
        setAiError("Stopped. Your key and cached answers are untouched.")
      } else {
        const failure = caught as Error & { hint?: string }
        setAiError(failure.hint ? `${failure.message} ${failure.hint}` : failure.message)
      }
    } finally {
      setAiRunning(false)
      setAiProgress(null)
      abortRef.current = null
    }
  }, [analysis, aiConfig])

  const cancelAi = useCallback(() => {
    abortRef.current?.abort()
  }, [])

  const applyAi = useCallback(() => {
    if (!aiResult) return
    const next = mergeOverrides(overrides, aiResult.suggestions)
    setOverrides(next)
    saveOverrides(next)
    if (aiResult.verdict.trim()) setAiVerdict(aiResult.verdict.trim())
    setAiResult(null)
    setAiOpen(false)
  }, [aiResult, overrides])

  const discardAi = useCallback(() => {
    setAiResult(null)
    setAiError(null)
  }, [])

  const clearOverrides = useCallback(() => {
    setOverrides({})
    saveOverrides({})
    setAiVerdict(null)
  }, [])

  return {
    // data
    analysis,
    month,
    statements,
    isParsed: Boolean(statements && statements.length > 0),
    overridesCount: Object.keys(overrides).length,
    // ingest
    ingest,
    ingestCount,
    error,
    password,
    ingestFiles,
    submitPassword,
    skipLockedFile,
    cancelIngest,
    resetToDemo,
    dismissError: () => setError(null),
    // ai
    aiConfig,
    aiOpen,
    aiRunning,
    aiProgress,
    aiResult,
    aiError,
    aiReady: isConfigured(aiConfig),
    entityCount,
    setAiOpen,
    setAiConfig,
    runAi,
    cancelAi,
    applyAi,
    discardAi,
    clearOverrides,
    // tracker
    budgets: tracker.budgets,
    manualTxns: tracker.manualTxns,
    addManual,
    deleteManual,
    setBudget,
  }
}

export type OwomidaSession = ReturnType<typeof useOwomida>
