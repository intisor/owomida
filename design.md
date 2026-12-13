# Owomida — Design Specification

> A visual autopsy of one month of your own money.
> **Version** 1.0 · 10 December 2026 · Target: web (mobile-first), Figma Make handoff.

**Status legend** — `Live` exists in the build today · `Reskin` exists but must be
repainted to this spec · `New` designed here, not yet built.

---

## 1. What this product is

Drop the PDFs from every Nigerian bank account you own. Owomida parses them on
the device, cancels the transfers you made to yourself, and rebuilds the month as
one vertical river of money draining downwards until only "still yours" is left.

**Personality:** forensic, candid, warm.
**Anti-personality:** corporate, scolding, cute, "AI-powered".

The user is not a customer being onboarded. They are the subject of an
examination they requested, and they already suspect the answer.

---

## 2. Five principles

| # | Principle | Because |
| --- | --- | --- |
| 1 | **Evidence over vibes** | Every number on screen must trace to rows. Show the arithmetic (`opening + inflow − outflow = remaining`) instead of asking for trust. Verification is the product. |
| 2 | **Candour without shame** | State the fact; never moralise. People abandon money apps that make them feel judged — the job is to hand them the mirror, not the lecture. |
| 3 | **Paper, not glass** | Flat paper, hairline rules, ink. No blur, no glow, no gradient mesh. The aesthetic of a document is the aesthetic of truth. |
| 4 | **One vertical story** | Money flows **down**. No pie charts, no Sankey spaghetti, no grid of twelve equal-weight cards competing for attention. Sequence is the insight. |
| 5 | **Nothing is a dead end** | Every aggregate is tappable and opens its transactions. A number you cannot interrogate is decoration. |

---

## 3. Visual direction — "Forensic Ledger"

The mental model is **a bank statement annotated by a friend who does audit for a
living**: warm paper, ruled columns, a highlighter, one rubber stamp.

It is deliberately the opposite of the current fintech default (near-black navy,
violet gradient, glass cards, neon mint). That look says *startup demo*; this one
says *your actual money, on paper, in front of you*.

### 3.1 Banned (anti-slop rules)

These are hard rules, not preferences. If a screen needs one of these to work,
the layout is wrong.

- ✗ Dark navy backgrounds (`#0B1220`, `#070A10`, "midnight" anything).
- ✗ Violet→blue→pink gradient text, glows, or "aurora" blobs.
- ✗ Glassmorphism, backdrop blur on cards, translucent layers stacked 3 deep.
- ✗ Neon accents (`#4ADE80`, `#22D3EE`) as primary colour.
- ✗ Emoji in UI chrome; sparkle icons used to mean "smart".
- ✗ "AI-powered", "supercharged", "revolutionary" in any string.
- ✗ Rounded-3xl everything. Paper has corners.
- ✗ Charts that encode the same number twice (bar + donut + number).
- ✗ Drop shadows deeper than 1px, except the bottom sheet.
- ✗ Centred body paragraphs longer than two lines.

---

## 4. Colour

Warm paper stock, letterpress ink, and three working accents. Every hue is
low-chroma except the three that carry meaning — colour is rationed so that when
it appears it *means* something.

### 4.1 Surfaces & ink

| Token | Hex | Role | Psychology |
| --- | --- | --- | --- |
| `paper` | `#F6F1E7` | App canvas | Warm off-white reads as *document*, not *app*. Cool white feels clinical; pure white feels unfinished. Warmth lowers threat response. |
| `paper-2` | `#EDE6D8` | Wells, sunken rows, code | One step darker so grouping works without borders. |
| `paper-3` | `#E3DAC8` | Hover, pressed | Physical feedback, like a page being pressed. |
| `ink` | `#14130F` | Primary text, numbers | Near-black warm grey ≈16.5:1 on paper. Pure black is harsh and screen-like; warm ink reads printed. |
| `ink-60` | `#5A554A` | Secondary text | ≈6.6:1. All body copy that is not a headline. |
| `ink-40` | `#8A8273` | Metadata ≥18px, disabled | ≈3.4:1 — **never** for body text. |
| `rule` | `#D9CFBC` | Hairline rules, borders | Ledger rules. 1px, never 2px. |
| `rule-strong` | `#BDB29C` | Section dividers, axis | For structure the eye should follow. |

### 4.2 Meaning

| Token | Hex | Role | Psychology |
| --- | --- | --- | --- |
| `ledger` | `#1C6B43` | Money retained, "still yours", positive checks | Bottle green = growth and safety, but desaturated so it reads *institutional record*, not *buy button*. ≈5.8:1. |
| `brick` | `#B4341F` | Outflow, failures, "left" | Red is the universal loss signal; brick rather than fire-engine red because this is a post-mortem, not an alarm. Evokes a rubber "PAID" stamp. ≈5.4:1. |
| `marker` | `#E8B23A` | Attention wash, highlights, micro-spend | Highlighter ochre. Yellow is the fastest peripherally-detected hue, so it pulls the eye to the one line you must read. Used as **fill behind ink**, never as text colour. |
| `slate` | `#55606E` | Neutral data, charges, "other" | Cool counterweight so the warm palette does not become monotone. |

**Rules of use**
1. `brick` is never a background wash across a whole card. It appears as text, a
   3px left rule, or a 12% tint at most.
2. `ledger` is reserved for *what survived*. Never use it for a CTA.
3. `marker` highlights at most **one** phrase per viewport.
4. Amounts are `ink`; only the *category* colour is coloured. Colour-coded money
   turns a report into a casino.

### 4.3 Category palette (data only)

Muted print inks, not rainbow. The top three slices use the saturated value; the
tail drops 20% saturation so the eye lands on what matters.

| Category | Hex |
| --- | --- |
| Food & groceries | `#B4341F` |
| School & fees | `#3D6B80` |
| Rent & housing | `#5B4B8A` |
| POS & cash out | `#6E6656` |
| Transfers to people | `#A9701F` |
| Clothing | `#1F7A6B` |
| Airtime & data | `#4E7A2E` |
| Transport | `#C2562A` |
| Electronics | `#4A6FA5` |
| Bills & utilities | `#B08A1E` |
| Health | `#2E7D4F` |
| Bank charges & taxes | `#8A8273` |
| Subscriptions | `#55606E` |
| Family & gifts | `#9B3D63` |
| Uncategorised | `#8A8273` |

### 4.4 Dark variant (if ever required)

Warm charcoal — **never navy**:

`canvas #17150F` · `surface #1E1B14` · `rule #2E2A20` · `text #F2ECDD` ·
`ledger #7BBA8E` · `brick #E5806C` · `marker #E8B23A`. Hues are lifted only far
enough to clear 4.5:1; nothing gains saturation.

---

## 5. Typography

Three families, each with one job. All on Google Fonts, so Figma Make has them.

| Role | Family | Why |
| --- | --- | --- |
| Display / headlines | **Fraunces** (600, `WONK 1`, `SOFT 0`, opsz auto) | A serif with a wobble axis. Editorial, human, slightly typo-printed — the opposite of an "AI" grotesque. Reads like a report cover. |
| UI / body | **Inter** (400/500/600) | Neutral, dense, superb at 12–15px. Gets out of the way of the serif. |
| Numerals / data | **IBM Plex Mono** (400/500, `font-variant-numeric: tabular-nums`) | Money must align in columns. Mono also signals *machine-extracted record*. |

### 5.1 Scale (mobile → desktop)

| Style | Size / line-height | Tracking | Use |
| --- | --- | --- | --- |
| `display-xl` | 44 → 64 / 0.95 | −0.03em | Landing h1 only |
| `display-l` | 30 → 34 / 1.06 | −0.02em | Report verdict line |
| `title` | 22 / 1.2 | −0.01em | Sheet titles, section h2 |
| `body-l` | 15 / 1.55 | 0 | Lede paragraphs |
| `body` | 13 / 1.5 | 0 | Default copy |
| `label` | 11 / 1.2 | 0.12em, uppercase, 600 | Section eyebrows, table headers |
| `micro` | 10.5 / 1.35 | 0.01em | Metadata, timestamps |
| `num-xl` | 34 / 1 | −0.01em, mono | Pool total |
| `num-l` | 22 / 1 | −0.01em, mono | Stat cards, still-yours |
| `num` | 16 / 1 | 0, mono | River rows |
| `num-s` | 12.5 / 1 | 0, mono | Table amounts, counts |

**Rules**
- Never bold a number to emphasise it; make it bigger or place `marker` behind it.
- Exact mode always shows 2 decimals. Share mode never shows `₦`.
- No letter-spacing on lowercase body; tracking only on uppercase labels.
- Maximum two families visible in any one component. Mono counts as data, not text.

---

## 6. Space, shape, depth

- **Base unit 4px.** Scale: 4, 8, 12, 16, 20, 24, 32, 40, 56, 72.
- **Gutters** 20px mobile, 24px desktop. Report column max **720px**; landing max **1080px**.
- **Radius:** 2px (stamp, chips-as-tags), 6px (inputs, buttons), 10px (cards), 16px (sheets). Pills (`999px`) only for filter chips and the privacy toggle.
- **Depth:** hairlines do the work. Cards are `paper` on `paper` + 1px `rule`, or `paper-2` wells with no border. The only shadow in the product is the bottom sheet: `0 -8px 40px rgba(20,19,15,0.18)`.
- **Borders:** 1px always; 2px only for focus rings and the stamp.

---

## 7. Signature elements

These five motifs are the identity. They repeat; nothing else is decorative.

### 7.1 The ledger rule
Every list row is separated by a 1px `rule`, full-bleed to the gutter, with the
amount right-aligned in mono. Rows are not rounded cards. This single decision
does most of the anti-slop work: it reads as a statement, not a feed.

### 7.2 The stamp
The month's verdict is set as a rubber stamp: 2px `brick` (or `ledger`) border,
`paper` fill, rotated **−2.5°**, uppercase `label` line reading `THE VERDICT`, then
the sentence in `display-l`. Slight ink irregularity via a 3% noise overlay.
Used **once** per report. It is the screenshot people share.

### 7.3 The marker
An ochre block behind a phrase, with a 2px skew (−1°) so it looks dragged by hand,
extending 4px past the text on each side. One per viewport maximum. Applied to the
single line that explains the month (e.g. **74 purchases under ₦5,000**).

### 7.4 The receipt edge
Cards that represent a document (share card, PDF file chip, statement summary) get
a 6px zig-zag bottom edge instead of a straight border. The share card is a
receipt; it should look tearable.

### 7.5 The pipe
The river's connective tissue: a filled quadrilateral that tapers from the
balance before a slice to the balance after. Flat 12% ink fill with a 1px
`rule-strong` edge; no gradient, no glow. Its **width is the story**: the month
starts full and ends thin.

---

## 8. Iconography & imagery

- **Icons:** Lucide, 1.6px stroke, 16/20/24px, colour `ink-60`, never filled.
- **Imagery:** none. No stock photography, no 3D blobs, no isometric coins. The
  only "images" are redacted statement crops and the generated share card.
- **Logo mark:** a 24px paper stub — rectangle, 2px radius, zig-zag bottom edge,
  with a `ledger` ink dot in the upper right. Wordmark: `Owo` in Inter 600 +
  `mida` in `ledger`, no gradient.
- **Texture:** a single 3% paper grain over `paper` surfaces (SVG feTurbulence).
  No other texture anywhere.

---

## 9. Data visualisation

### 9.1 The river (hero component)

Mobile geometry. The rail and the pipe band are fixed px; everything else is
fluid from 320px up, inside the 720px report column:

```
│ rail 56 │ pipe 32 │ content (fluid, min 220) │
```

- Row height **88px** (96 if the label wraps). The rail has no gaps: pipes are
  contiguous, so the column reads as one body of water.
- Balance width: `w(pct) = 4 + (pct/100) × 42` px, clamped `[4, 46]`, centred in
  the 56px rail. A 4px floor means even 0.3% is visible.
- Pipe stroke: `t = clamp(pct × 0.78, 3, 52)` px, with a centre line at 16% of
  `t` in the slice colour at 95% opacity.
- Pool header: `num-xl` total + a 6px full-width `ink` bar.
- Terminal row: "Still yours" card, `ledger` 12% tint, 1px `ledger` border, the
  remaining total in `num-l ledger`, plus the residual breakdown in `micro`.
- Rows are buttons. Whole row is the hit target (≥88px tall).
- In share mode the total becomes a percentage and the bar widths remain — shape
  without amounts.

**Accessibility:** the rail SVG is `aria-hidden`; each row button carries
`aria-label` with label, amount and count. The river also renders a visually
hidden ordered list of the same data for screen readers.

### 9.2 Everything else

| Element | Spec |
| --- | --- |
| Stat trio (came in / left / still yours) | Three columns separated by vertical 1px rules, `label` above, `num-l` below, no cards. |
| People leaderboard | Ledger-rule rows: rank in `num-s ink-40`, name, `n payments · x% of spend` in `micro`, amount right-aligned. |
| Time-of-day | Four rows: Morning / Afternoon / Evening / Late night, 6px bars, late night in `brick`. |
| Trust checks | Rows with a 14px `ledger` tick or `brick` cross, headline in `body` 500, detail in `micro ink-60`. |
| Share card | 1080×1920 PNG: paper background, stamp verdict, top-6 category bars, three behavioural stats, torn bottom edge, `owomida.app` in `micro`. |

---

## 10. Motion

| Token | ms | Easing | Use |
| --- | --- | --- | --- |
| `fast` | 120 | `cubic-bezier(.2,.8,.2,1)` | Hover, press, checkbox |
| `base` | 180 | `cubic-bezier(.2,.8,.2,1)` | Row open, tab switch, pipe reflow |
| `slow` | 240 | `cubic-bezier(.16,1,.3,1)` | Sheet enter, river first paint |

- River rows enter with `riseIn` (translateY 12px → 0, opacity 0 → 1), staggered
  **24ms**, capped at 8 rows so long lists do not crawl.
- Pipes morph width on lens change; they never fade out and in.
- No bounce, no spring, no parallax, no autoplay counting numbers.
- `prefers-reduced-motion: reduce` → all durations 0ms, opacity-only transitions.

---

## 11. Voice

Short sentences. Second person. Money facts first, feeling second. Never scold,
never congratulate, never exclamation marks, never emoji.

| Context | Don't | Do |
| --- | --- | --- |
| Verdict | "You're overspending!" | "Food took the biggest bite at 8%. The rest is small and repeated." |
| Empty state | "Oops! Nothing here yet 🎉" | "No transactions in these files yet." |
| Error | "Something went wrong." | "That password didn't open the file. Try again." |
| Micro-spend | "Watch out for these!" | "74 purchases under ₦5,000 quietly took 44% of everything you spent." |
| Privacy | "We take your privacy seriously." | "Turn on airplane mode and it still works." |
| AI | "Our AI magically understands you." | "11 counterparties the dictionary couldn't name. Let a model guess, or fix them by hand." |

Nigerian English is the register: `₦`, "akara", "house commitment fee", "POS",
"airtime". Idiom belongs in the *data*, not in jokes.

---

## 12. Screens

### 12.1 Inventory

| # | Screen / state | Route | Status | Purpose |
| --- | --- | --- | --- | --- |
| S1 | Landing | `/` | Reskin | Convince in one viewport; drop zone is the product |
| S2 | File drop + drag state | S1 | Reskin | Accept PDFs, show bank support |
| S3 | Parsing overlay | modal | Reskin | Reassure: parsing locally |
| S4 | Password prompt | modal | Reskin | Unlock one protected PDF |
| S5 | Report — By category | `/report` | Reskin | The river, the verdict, the checks |
| S6 | Report — By hour | `/report` | Reskin | Same river, time lens |
| S7 | Report — By person | `/report` | Reskin | Same river, counterparty lens |
| S8 | Slice detail sheet | overlay | Reskin | Every transaction behind a slice |
| S9 | AI panel — configure | overlay | Reskin | Provider, key, model, privacy toggle |
| S10 | AI panel — results | overlay | Reskin | Suggestions with confidence + reasons |
| S11 | Share card (generated) | canvas | Reskin | 1080×1920 PNG for WhatsApp/X |
| S12 | Error banner | global | Reskin | Which file failed and why |
| S13 | Empty / negative states | `/report` | New | No debits; outflow > pool |

Lenses (S5–S7) are **one screen with three data states**, not three screens. Same
layout, same river geometry; only labels, colours and the trailing rows change.

### 12.2 S1 — Landing

```
┌──────────────────────────────────────────────┐
│ ▣ Owomida            ◇ Runs on your phone    │  header, 56px
├──────────────────────────────────────────────┤
│ NO SIGN-UP · NO BVN · NO UPLOAD              │  label, ink-60
│                                              │
│ Where did the                                │  display-xl, Fraunces
│ money actually go?                           │  "money" gets marker
│                                              │
│ Drop the PDFs from every account you own.    │  body-l, ink-60, max 46ch
│                                              │
│ [ See a real month → ]   Nov–Dec 2026 · OPay + GTBank   │
│ ──────────────────────────────────────────── │  rule
│ 0 files    100% on-device    ₦0 cost         │  stat trio, no cards
├──────────────────────────────────────────────┤
│ ┌ paper-2 well ────────────────────────────┐ │
│ │ STEP 1 — DROP THE EVIDENCE               │ │
│ │        ┌ · · · · · · · · ┐               │ │  dashed 2px rule
│ │        │   Drop PDFs     │               │ │
│ │        │  [Choose files] │               │ │
│ │        └ · · · · · · · · ┘               │ │
│ │  OPay   GTBank   UBA   + more            │ │  chips
│ │  ▸ Airplane mode and it still works.     │ │
│ └──────────────────────────────────────────┘ │
├──────────────────────────────────────────────┤
│ THE RECEIPT                                  │
│ ┌ redacted statement crop ─────────────────┐ │  New: replaces 3 icon cards
│ │ 18 Nov  POS · RONKE BOBOLA   −₦500       │ │
│ │ 23 Nov  POS · RONKE BOBOLA   −₦500       │ │  marker on this repeat
│ │ 7 Dec   MUIZ ONIMISI DAMISA  −₦1,600     │ │
│ └──────────────────────────────────────────┘ │
│ Self-transfers cancelled · Charges exposed   │  micro, two columns
└──────────────────────────────────────────────┘
```

Psychology: the hero question is the user's own thought, not a benefit claim.
`marker` on one word gives the eye a landing point without a gradient. The stat
trio answers the three objections (cost, privacy, effort) before they're asked.

### 12.3 S5 — Report (the product)

```
┌──────────────────────────────────────────────┐
│ ▣ Owomida        ✦ AI   [% share]  [Export]  │  sticky, paper/95 + 1px rule
│ (By category) By hour  By person        + Add│  pill tabs
├──────────────────────────────────────────────┤
│ ● OPay 67 rows   ● GTBank 19 rows   1 Nov–9 Dec│  source chips
│                                              │
│ ┌ THE VERDICT ──────────────────────────────┐│  stamp, rotated −2.5°
│ │ School & fees was the biggest pipe, but   ││
│ │ 74 tiny purchases took 44% of it.         ││
│ └───────────────────────────────────────────┘│
│                                              │
│ CAME IN        │ LEFT          │ STILL YOURS  │  stat trio w/ vertical rules
│ ₦237,394.09    │ ₦215,972.25   │ ₦21,421.84   │
│ ──────────────────────────────────────────── │
│ EVERYTHING THAT CAME IN                      │
│ ₦237,394.09                                  │  num-xl
│ ████████████████████████████████████████████ │  pool bar
│                                              │
│ ▐▌███ School & fees        −₦77,461   35.9% › │
│  ▐▌██  Rent & housing      −₦44,000   20.4% › │  pipes taper downward
│   ▐▌█  POS & cash out      −₦24,220   11.2% › │
│    ▐▌  Transfers to people −₦22,150   10.3% › │
│     ▐  Food & groceries    −₦18,790    8.7% › │
│      ▏ … 7 more categories                   │
│                                              │
│ ┌ STILL YOURS ─────────────────────────────┐ │  ledger tint
│ │ ₦21,421.84            9.0% of the pool   │ │
│ │ GTBank closing          ₦11,124.34       │ │  residual, micro
│ │ OPay OWealth             ₦4,996.46       │ │
│ │ OPay Spend & Save        ₦5,301.04       │ │
│ └──────────────────────────────────────────┘ │
│                                              │
│ WHAT THE NUMBERS SAY                         │
│ 4 insight cells, 2×2, no cards — rules only  │
│                                              │
│ WHERE YOUR MONEY LIVES                       │
│ 1 Remita Checkout          ₦73,461  1 payment│  ledger rows
│ 2 Adewuyi Abdulwajeed A.   ₦40,000  1 payment│
│ 3 Unlabelled / POS         ₦18,751  19 pmts  │
│ …                                            │
│ TRUST CHECKS                                 │
│ ✓ OPay totals · ✓ GTBank balance · ✓ pool    │
└──────────────────────────────────────────────┘
```

Psychology of the sequence: verdict → totals → river → behaviour → people →
proof. Confidence first (a stamped judgement), then the evidence, then the
arithmetic that lets a sceptic verify it. Never lead with a wall of charts.

### 12.4 S8 — Slice detail sheet

Bottom sheet, max-height 88vh, radius 16 top, drag handle 36×4 `rule`.
Header: title (`title`), subtitle `₦ total · 35.9% of spend · 2 transactions`
(`micro`). Body: ledger-rule rows — description (truncate), `date · time · bank`
in `micro`, amount right in `num-s`. Sorted by amount desc. Close button 44px.
Sheet is the only place the 1px-of-depth rule is broken, deliberately: it floats
above the page.

### 12.5 S9 / S10 — AI panel

Two states of one sheet. **Configure:** provider grid (2 columns, 5 options, the
selected one is `paper-3` with a 2px `ink` left rule), API key, model with
datalist, one-line cost, privacy sentence with an inline toggle, primary button
"Run AI pass on 13 unclear entities". **Results:** verdict block, suggestion rows
(checkbox, name, `from → to`, confidence bar, reason in italic `micro`), then
"Fix by hand" list of dropdowns, sticky footer `Apply`.

Psychological notes: the confidence bar exists so the user can distrust a
low-confidence guess instead of distrusting the whole feature. Nothing applies
without an explicit click — agency is the trust mechanism.

---

## 13. States & edge cases

| State | Rule |
| --- | --- |
| No debits found | River hidden; stamp reads "No outflow in this period." Keep the pool. |
| Outflow > pool | `remaining` clamps at 0; stamp goes `brick`; line "You ended the period below zero." |
| One bank only | No self-transfer claim; checks show the single statement only. |
| Unknown bank | Parse with the generic reader; chip shows `Unknown · 41 rows` in `slate`. |
| Locked PDF | Password sheet, error text in `brick` under the field, "Skip file" is equal-weight. |
| Long names | Truncate to one line; the sheet shows the full string. |
| Offline | App fully works; AI panel's run button explains the network requirement. |
| Reduced motion | 0ms, opacity only. |
| 320px width | Gutters drop to 12px and the rail to 44px, so content keeps ≥228px. Labels truncate; no horizontal scroll. |

---

## 14. Accessibility checklist

- [ ] Every text/background pair ≥4.5:1 (≥3:1 for ≥18px or bold ≥14px).
- [ ] Colour never carries meaning alone — always label + number.
- [ ] Focus visible: 2px `ink` ring, 2px offset, on every interactive element.
- [ ] Hit targets ≥44×44px, river rows ≥88px.
- [ ] River has a screen-reader equivalent (hidden ordered list).
- [ ] Sheet traps focus, `Esc` closes, returns focus to the trigger.
- [ ] Privacy toggle announces state: `aria-pressed` + "share mode on".
- [ ] Motion respects `prefers-reduced-motion`.
- [ ] Zoom to 200% without clipping; no fixed heights on text containers.

---

## 15. Migration map (current build → this spec)

The shipped app is the dark variant. Repaint is mechanical — no layout change.

| Current | → New | Note |
| --- | --- | --- |
| `void #070A10` | `paper #F6F1E7` | Global background |
| `panel #0C121B` / `panel-2 #111A25` | `paper #F6F1E7` / `paper-2 #EDE6D8` | Surfaces |
| `line #1B2532` | `rule #D9CFBC` | All hairlines |
| `text #E8EEF7`, `white/90…/25` | `ink`, `ink-60`, `ink-40` | Opacity ramps map 1:1 to token ramp |
| `mint #4ADE80` | `ledger #1C6B43` | Positive only |
| `ember #FB7185` | `brick #B4341F` | Outflow only |
| `ice #7DD3FC` | `slate #55606E` | Neutral data |
| `amber #FBBF24` | `marker #E8B23A` | Fill behind ink, not text |
| `glow-mint`, `grain` blobs | delete | Principle 3 |
| `rounded-2xl/3xl` cards | 10px radius or no card | Ledger rules instead |
| System sans | Fraunces / Inter / IBM Plex Mono | Three families, three jobs |

---

## 16. Handing this to Figma Make

**Should you hand it off?** Yes — Owomida is a good Make candidate because it is
a small number of screens built from one repeated data structure. But Make
degrades on *quantity*, so hand off **six frames and one component set**, not
thirteen screens.

The working bundle lives in [`handoff/`](handoff/README.md): `tokens.css` (the
palette and type ramp as real CSS), `month.json` (the demo month's exact
figures, so Make cannot invent numbers) and `figma-make-prompt.md` (the prompt,
plus drift corrections to send when the output goes soft). The summary below
explains the reasoning; the bundle is what you actually attach.

### 16.1 What to put in the file

| Page | Contents |
| --- | --- |
| `00 Cover` | Title, one-paragraph product line, this doc link, palette strip |
| `01 Foundations` | Colour variables, type ramp specimen, spacing/radius rulers |
| `02 Components` | The set below, each with variants + props |
| `03 Screens` | S1, S5, S6, S8, S10, S11 at any mobile width — the site is responsive, the frame is only for review (S11 at 1080×1920) |
| `04 States` | Empty, negative, locked, error, 320px, reduced-motion note |
| `05 Prototype` | Drop → parse → report → sheet → AI panel → apply |

**Frame naming:** `S05 Report / By category / mobile` — screen, state, width. Never
`Frame 42`.

**Component set (build these once, reuse everywhere):**

1. `Button` — variants `primary | secondary | ghost | stamp`, states `default | hover | pressed | disabled`.
2. `Chip` — `bank | filter | tag`, selected state.
3. `StatCell` — `label`, `value`, `tone (ink|ledger|brick)`.
4. `RuleRow` — `leading`, `title`, `meta`, `amount`, `chevron?`. The atom of the whole app.
5. `RiverRow` — `slice`, `widthPct`, `deltaPct`, `lens`, `shareMode`.
6. `Pipe` — `widthTop`, `widthBottom`, `height` (SVG, no gradient).
7. `Stamp` — `tone`, `label`, `sentence`, `rotation`.
8. `Sheet` — `title`, `subtitle`, `body`, `footer`.
9. `SuggestionRow` — `name`, `from`, `to`, `confidence`, `reason`, `checked`.
10. `Toast` — `tone`, `message`.

**Variables** (Figma variables, mode `Light`, optional `Dark`):
`bg/canvas`, `bg/sunken`, `bg/hover`, `fg/primary`, `fg/secondary`, `fg/muted`,
`border/hairline`, `border/strong`, `accent/positive`, `accent/negative`,
`accent/attention`, `accent/neutral`, plus `data/*` for the 15 categories.
Spacing variables: `space/4…72`. Radius: `radius/2|6|10|16|full`.
Text styles named exactly as §5.1 (`display-xl`, `num-l`, …).

### 16.2 Prompt to paste into Figma Make

> Build the Owomida report as a responsive web page, mobile-first, with the
> report column capped at 720px, using the attached design system.
> Warm paper background `#F6F1E7`, near-black warm ink `#14130F`, hairline rules
> `#D9CFBC`, accent green `#1C6B43`, accent red `#B4341F`, marker yellow
> `#E8B23A` used only as a highlight behind text. Type: Fraunces 600 for
> headlines, Inter for UI, IBM Plex Mono with tabular numerals for every amount.
> No gradients, no blur, no glow, no dark navy, no rounded-3xl cards — lists are
> separated by 1px rules. Build a sticky header (logo, AI pill, share toggle,
> export), a verdict set as a rubber stamp rotated −2.5°, a three-column stat row
> separated by vertical rules, a vertical "river": a 56px rail of tapered
> polygons beside a 32px band of strokes whose width equals that slice's share,
> with the total in 34px mono above and a green "still yours" block below. Then
> the insight grid, the people list, and the trust checks. Content comes from the
> JSON I pasted; use those exact amounts and labels.

### 16.3 What *not* to hand off

- The share card's canvas renderer — it is `canvas.toDataURL`, not DOM. Hand off
  S11 as a frame and implement it in code.
- PDF parsing, self-transfer matching, AI calls — logic, not design.
- The privacy toggle's data substitution (`₦` ↔ `%`) — spec it, prototype it, but
  Make cannot compute it.

### 16.4 Acceptance test for the Make output

1. Squint: is there exactly one stamp, one marker, one coloured amount column?
2. Does every list row sit on a 1px rule with a right-aligned mono amount?
3. Any hex from §3.1 present? Reject.
4. At 320px, does anything scroll horizontally? Reject.
5. Does the river visibly *narrow* from top to bottom? If all pipes look equal,
   the width mapping is wrong.

---

## 17. Open questions

1. Landing hero: keep the annotated receipt (S1) or lead straight with the drop
   zone? Recommend: receipt, because the drop zone alone does not explain why.
2. Should "still yours" include the residual accounts (OWealth, Spend & Save) as
   separate rows, or keep them nested? Recommend nested — one number to remember.
3. Do we need a month-over-month comparison in v1? Recommend no: comparison
   multiplies screens for a feature nobody asked for yet.
4. Naira symbol: `₦` in mono or the word "naira" in copy? Recommend `₦` in data,
   "naira" never.
