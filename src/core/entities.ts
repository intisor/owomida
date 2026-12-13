import type { Txn } from "./types"

const norm = (value: string) => value.toUpperCase().replace(/[^A-Z]/g, "")

/**
 * A stable identity for "who got this money". Bank narrations mangle names
 * ("RON KE BOBOLA", "BOBOLA RONKE ELIZABETH") but collapse to the same key once
 * whitespace and punctuation are gone.
 */
export function entityKey(txn: Txn): string {
  if (txn.person) return `p:${norm(txn.person).slice(0, 28)}`
  const words = txn.description
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !/^\d+$/.test(w))
    .slice(0, 2)
    .join("")
  return `m:${words.slice(0, 28) || "misc"}`
}

const NOISE = new Set([
  "POS",
  "PUR",
  "WD",
  "TRF",
  "NIP",
  "REF",
  "SELF",
  "VIA",
  "CASH",
  "TRANSFER",
  "OUTWARD",
  "INSTANT",
  "PAYMENT",
  "LANG",
  "ONNG",
  "NG",
  "OPAY",
  "MONIE",
  "POINT",
  "PALMPAY",
  "GTBANK",
  "GTB",
  "UBA",
  "BANK",
])

/** The human part of a narration ("akara", "house commitment fee", "pepsi"). */
function noteFor(txn: Txn): string | null {
  const parts = txn.description
    .split("|")
    .map((p) => p.trim())
    .filter(Boolean)
  if (parts.length > 1) {
    const last = parts[parts.length - 1]
    if (last && last.length < 32 && !/^[\d*]+$/.test(last) && !/^\d+\*+/.test(last)) {
      return last
    }
  }
  const nameWords = new Set((txn.person ?? "").toUpperCase().split(/\s+/))
  const words = txn.description
    .toUpperCase()
    .replace(/[^A-Z ]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !NOISE.has(w) && !nameWords.has(w))
  const tail = words.slice(-3).join(" ").trim()
  return tail || null
}

export interface EntitySummary {
  id: string
  key: string
  name: string
  count: number
  total: number
  avgHour: number
  notes: string[]
  current: string
  banks: string[]
}

export function buildEntities(txns: Txn[], display: (t: Txn) => string): EntitySummary[] {
  const groups = new Map<string, Txn[]>()
  for (const txn of txns) {
    const key = entityKey(txn)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(txn)
  }

  return [...groups.entries()]
    .map(([key, group]) => {
      const total = group.reduce((s, t) => s + t.debit, 0)
      const notes = [...new Set(group.map(noteFor).filter(Boolean) as string[])].slice(0, 4)
      const hours = group.reduce((s, t) => s + t.hour, 0)
      return {
        id: "",
        key,
        name: display(group[0]),
        count: group.length,
        total,
        avgHour: Math.round(hours / group.length),
        notes,
        current: group[0].category || "other",
        banks: [...new Set(group.map((t) => t.bank))],
      }
    })
    .sort((a, b) => b.total - a.total)
}

/** Small, non-identifying fingerprint for the local suggestion cache. */
export function fingerprint(value: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(36)
}
