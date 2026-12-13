import { createContext, useContext } from "react"
import type { MonthView } from "./core/monthView"

/**
 * The report tree is always wrapped in App. A null default catches a component
 * rendered outside the provider instead of silently showing demo numbers.
 */
export const MonthContext = createContext<MonthView | null>(null)

/** True when the reader uploaded statements rather than opening the demo. */
export const ParsedContext = createContext(false)

export function useMonth(): MonthView {
  const month = useContext(MonthContext)
  if (!month) throw new Error("useMonth must be used inside MonthContext.Provider")
  return month
}

export function useIsParsed(): boolean {
  return useContext(ParsedContext)
}
