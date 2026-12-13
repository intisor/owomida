import { useEffect, useState } from "react"
import type { PasswordRequest } from "./session"

export interface PasswordPromptProps {
  request: PasswordRequest | null
  onSubmit: (password: string) => void
  onSkip: () => void
  onCancel: () => void
}

export default function PasswordPrompt({
  request,
  onSubmit,
  onSkip,
  onCancel,
}: PasswordPromptProps) {
  const [value, setValue] = useState("")

  useEffect(() => {
    setValue("")
  }, [request?.fileName, request?.wrong])

  if (!request) return null

  return (
    <div className="sheet-backdrop" onClick={onCancel}>
      <section
        className="sheet detail-sheet ai-sheet password-sheet"
        onClick={(event) => event.stopPropagation()}
        aria-label="Unlock statement"
      >
        <div className="sheet-handle" />
        <button className="sheet-close" onClick={onCancel} aria-label="Close">
          ×
        </button>
        <p className="eyebrow">Password protected</p>
        <h2>Unlock the statement</h2>
        <p className="sheet-summary">
          {request.fileName} is encrypted. GTBank normally uses the first four letters of
          your surname plus the last four digits of the account number.
        </p>
        <form
          className="ai-form"
          onSubmit={(event) => {
            event.preventDefault()
            if (value.trim()) onSubmit(value.trim())
          }}
        >
          <div className="ai-row">
            <label htmlFor="pdf-password">PDF password</label>
            <input
              id="pdf-password"
              type="password"
              autoComplete="off"
              autoFocus
              value={value}
              onChange={(event) => setValue(event.target.value)}
            />
          </div>
          {request.wrong && (
            <p className="ai-error">That password did not open the file. Try again.</p>
          )}
          <div className="ai-actions">
            <button className="primary-button" type="submit" disabled={!value.trim()}>
              Unlock
            </button>
            <button className="ai-secondary" type="button" onClick={onSkip}>
              Skip this file
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
