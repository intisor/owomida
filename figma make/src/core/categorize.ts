import { entityKey } from "./entities"
import type { Txn } from "./types"

export interface CategoryDef {
  key: string
  label: string
  color: string
  keywords: string[]
}

/**
 * Nigerian-first dictionary. The vast majority of rows should never need an
 * AI call: transfer notes, vendor names and telco strings are enough.
 */
export const CATEGORIES: CategoryDef[] = [
  {
    key: "charges",
    label: "Bank charges & taxes",
    color: "#8A8273",
    keywords: [
      "stamp duty",
      "stampduty",
      "ussd charge",
      "sms charge",
      "smscharge",
      "maintenance fee",
      "account maintenance",
      "commission",
      "vat on",
      "transfer fee",
      "service charge",
      "emtl",
      "electronic money transfer levy",
    ],
  },
  {
    key: "betting",
    label: "Betting",
    color: "#8C4A2F",
    keywords: [
      "bet9ja",
      "sportybet",
      "sporty bet",
      "1xbet",
      "betway",
      "betking",
      "nairabet",
      "baba ijebu",
      "bangbet",
      "msport",
    ],
  },
  {
    key: "subs",
    label: "Subscriptions",
    color: "#55606E",
    keywords: [
      "spotify",
      "netflix",
      "showmax",
      "dstv",
      "gotv",
      "youtube",
      "apple music",
      "applemusic",
      "prime video",
      "canon plus",
      "canonplus",
      "audiomack",
      "boomplay",
    ],
  },
  {
    key: "school",
    label: "School & fees",
    color: "#3D6B80",
    keywords: [
      "remita",
      "school fee",
      "schoolfee",
      "tuition",
      "class dues",
      "classdue",
      "manual",
      "handout",
      "acceptance fee",
      "exam fee",
      "jamb",
      "waec",
      "result checker",
      "lecture",
      "faculty",
      "department",
      "students",
    ],
  },
  {
    key: "housing",
    label: "Rent & housing",
    color: "#5B4B8A",
    keywords: [
      "house commitment",
      "commitment fee",
      "house rent",
      "rent",
      "landlord",
      "agency fee",
      "packing",
      "moving",
      "hostel",
      "accommodation",
      "caretaker",
      "estate",
    ],
  },
  {
    key: "health",
    label: "Health",
    color: "#2E7D4F",
    keywords: [
      "hospital",
      "pharmacy",
      "chemist",
      "clinic",
      "drug",
      "nhis",
      "hmo",
      "dental",
      "optician",
      "laboratory",
    ],
  },
  {
    key: "food",
    label: "Food & groceries",
    color: "#B4341F",
    keywords: [
      "akara",
      "beans",
      "bolus",
      "semovita",
      "semo",
      "eba",
      "amala",
      "rice",
      "yam",
      "garri",
      "beans",
      "pepper",
      "onion",
      "tomato",
      "eggs",
      "egg",
      "bread",
      "milk",
      "biscuit",
      "pureater",
      "pure water",
      "water",
      "pepsi",
      "coke",
      "drink",
      "snack",
      "coconut",
      "beef",
      "pie",
      "chicken",
      "suya",
      "shawarma",
      "food",
      "restaurant",
      "kitchen",
      "appetite",
      "macaroni",
      "noodle",
      "indomie",
      "provision",
      "grocery",
      "groceries",
      "supermarket",
      "shoprite",
      "spar",
      "market",
      "chowdeck",
      "glovo",
      "kfc",
      "cake",
      "sugar",
      "oil",
      "fish",
      "meat",
      "stew",
      "soup",
    ],
  },
  {
    key: "airtime",
    label: "Airtime & data",
    color: "#4E7A2E",
    keywords: [
      "airtime",
      "airtel",
      "mtn",
      "glo",
      "9mobile",
      "data bundle",
      "data plan",
      "recharge",
      "smile",
      "spectranet",
      "ntel",
    ],
  },
  {
    key: "transport",
    label: "Transport",
    color: "#356B78",
    keywords: [
      "bolt",
      "uber",
      "keke",
      "brt",
      "transport",
      "bus fare",
      "taxi",
      "flight",
      "airpeace",
      "fuel",
      "petrol",
      "diesel",
      "park",
      "toll",
    ],
  },
  {
    key: "clothing",
    label: "Clothing",
    color: "#1F7A6B",
    keywords: [
      "trouser",
      "round neck",
      "roundneck",
      "shirt",
      "cloth",
      "shoe",
      "sneaker",
      "tailor",
      "fabric",
      "ankara",
      "abaya",
      "hijab",
      "dress",
      "cap",
      "bag",
    ],
  },
  {
    key: "bills",
    label: "Bills & utilities",
    color: "#B08A1E",
    keywords: [
      "gas",
      "cooking gas",
      "electricity",
      "ikedc",
      "ekedc",
      "aedc",
      "phed",
      "nepa",
      "prepaid",
      "meter",
      "water bill",
      "waste",
      "lawma",
    ],
  },
  {
    key: "electronics",
    label: "Electronics",
    color: "#4A6FA5",
    keywords: [
      "electronics",
      "laptop",
      "charger",
      "4x4 box",
      "4x4box",
      "gadget",
      "power bank",
      "powerbank",
      "phone",
      "earpiece",
      "speaker",
    ],
  },
  {
    key: "family",
    label: "Family & gifts",
    color: "#7A4B6B",
    keywords: [
      "mummy",
      "daddy",
      "mum",
      "dad",
      "sister",
      "brother",
      "gift",
      "birthday",
      "wedding",
      "aso ebi",
      "asoebi",
      "black tax",
      "blacktax",
      "family",
    ],
  },
  {
    key: "pos",
    label: "POS & cash out",
    color: "#6E6656",
    keywords: [
      "pos wd",
      "pos wd",
      "cash withdrawal",
      "withdrawal by self",
      "pos pur",
      "pos purchase",
      "posweb",
      "pos transfer",
      "agent withdrawal",
      "cash out",
    ],
  },
  {
    key: "people",
    label: "Transfers to people",
    color: "#A9701F",
    keywords: ["transfer to", "outward transfer", "transfer between", "trf", "nip"],
  },
]

export const CATEGORY_MAP = new Map(CATEGORIES.map((c) => [c.key, c]))
export const UNCATEGORIZED: CategoryDef = {
  key: "other",
  label: "Uncategorized",
  color: "#6E6656",
  keywords: [],
}

function words(text: string): string {
  return text.toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim()
}

function hit(haystack: string, keyword: string): boolean {
  const k = keyword.toUpperCase()
  if (k.includes(" ")) return haystack.includes(k)
  // "onions", "biscuits", "eggs" are still "onion", "biscuit", "egg".
  const stem = k.endsWith("S") ? k.slice(0, -1) : k
  return new RegExp(`(^| )${stem}S?( |$)`).test(haystack)
}

export function categoryFor(txn: Txn): CategoryDef {
  const hay = words(`${txn.description} ${txn.person ?? ""}`)
  for (const cat of CATEGORIES) {
    for (const keyword of cat.keywords) {
      if (hit(hay, keyword)) return cat
    }
  }
  return UNCATEGORIZED
}

/**
 * Second pass: if you paid the same person for akara five times and left the
 * sixth narration blank, that sixth one is still food. This is the cheapest
 * "AI" there is — your own history.
 */
export function categorizeAll(
  txns: Txn[],
  overrides?: Record<string, string>,
): Txn[] {
  for (const txn of txns) {
    if (!txn.category) txn.category = categoryFor(txn).key
  }

  const byPerson = new Map<string, Map<string, number>>()
  for (const txn of txns) {
    if (!txn.person || txn.internal) continue
    const key = txn.person.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 24)
    if (!key) continue
    if (!byPerson.has(key)) byPerson.set(key, new Map())
    const bucket = byPerson.get(key)!
    bucket.set(txn.category, (bucket.get(txn.category) ?? 0) + 1)
  }

  for (const txn of txns) {
    if (txn.category !== "people" && txn.category !== "other") continue
    if (!txn.person) continue
    const key = txn.person.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 24)
    const bucket = byPerson.get(key)
    if (!bucket) continue
    let best = ""
    let bestCount = 0
    for (const [cat, count] of bucket) {
      if (cat === "people" || cat === "other") continue
      if (count > bestCount) {
        best = cat
        bestCount = count
      }
    }
    if (best && bestCount >= 2) txn.category = best
  }

  // Third pass: anything you or the model decided explicitly wins outright.
  if (overrides) {
    for (const txn of txns) {
      const next = overrides[entityKey(txn)]
      if (next && (CATEGORY_MAP.has(next) || next === "other")) {
        txn.category = next
      }
    }
  }

  return txns
}

export function categoryMeta(key: string): CategoryDef {
  return CATEGORY_MAP.get(key) ?? UNCATEGORIZED
}
