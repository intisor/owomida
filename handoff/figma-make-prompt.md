# Figma Make prompt

Paste **§1** as the prompt and attach `tokens.css`, `month.json`, `design.md`.
Run **§2** second, on the same file, once the report page exists. Then apply
**§3** as a follow-up message to correct the usual drift.

---

## §1 — Report screen (paste this, attach the three files)

Build a responsive web page for a personal-finance report called
Owomida. It is a post-mortem of one month of someone's own bank statements:
money flows **downwards** and the river narrows as it drains.

**Visual language.** Warm paper, printed ink, hairline ledger rules. The
reference is an annotated bank statement, not a dashboard.

- Background `#F6F1E7`, sunken wells `#EDE6D8`, hover `#E3DAC8`.
- Text `#14130F`; secondary `#5A554A`; muted `#8A8273` for metadata only.
- Hairlines `#D9CFBC` at exactly 1px. Dividers `#BDB29C`.
- Green `#1C6B43` only for money that survived. Red `#B4341F` only for money
  that left. Ochre `#E8B23A` only as a highlight **behind** text, never as a
  text colour. Slate `#55606E` for neutral data.
- Headlines **Fraunces 600** (serif, slightly editorial). UI **Inter**.
  Every amount **IBM Plex Mono** with tabular numerals.

**Hard bans.** No navy, charcoal-navy, or "midnight" background of any kind. No
gradients, no glow, no backdrop blur, no glass cards. No neon mint or cyan. No
emoji, no sparkle icons, no "AI-powered" copy. No `rounded-3xl` cards and no
drop shadows except the bottom sheet. Never bold a number — size it instead.

**Layout, top to bottom:**

1. Sticky header, 56px, paper background with a 1px bottom rule: small receipt
   logo + wordmark `Owo` (Inter 600) + `mida` (green); right side has an `AI`
   pill, a `₦ exact` toggle, and an `Export` button.
2. Lens tabs as filter pills: `By category` (selected), `By hour`, `By person`.
3. Source chips row: `● OPay 67 rows` · `● GTBank 19 rows` · `1 Nov – 9 Dec`.
4. **The verdict**: a rubber stamp — 2px red border, paper fill, rotated
   **−2.5°**, uppercase 11px tracked label `THE VERDICT`, then the sentence from
   `verdict.sentence` in Fraunces 30px. This is the only rotated element on the
   page.
5. **Stat trio**: three columns split by vertical 1px rules — `CAME IN`,
   `LEFT`, `STILL YOURS` — 11px uppercase labels above 22px mono amounts. No
   cards, no backgrounds.
6. **The pool**: label `EVERYTHING THAT CAME IN`, total `₦237,394.09` in 34px
   mono, then a full-width 6px near-black bar.
7. **The river** (hero). A 56px left rail plus a 32px band of pipes plus fluid
   content. One row per category, 88px tall, no vertical gaps between rows:
   - In the rail, a tapered quadrilateral whose width at the top equals the
     previous balance and at the bottom equals the balance after this slice —
     the column reads as one continuous body of water that visibly narrows to
     the bottom. Flat fill `rgba(20,19,15,0.12)` with a 1px `#BDB29C` edge.
   - In the pipe band, a vertical stroke whose thickness equals that slice's
     share of outflow (clamp 3–52px), coloured with the slice's own hex from
     `month.json`, with a 16% -lighter centre line.
   - Content: category label 13px Inter 500, `n payments` in 10.5px muted
     below it, and the amount right-aligned in 16px mono on a 1px bottom rule.
   - Top three slices are fully saturated; the tail drops 20% saturation.
   - Rows are pressable, 44px minimum target.
8. **Still yours**: a block with a 12% green tint, 1px green border, 22px green
   mono total, `9.0% of the pool` beneath, and the three residual lines from
   `month.json` in 10.5px muted inline rows.
9. **What the numbers say**: four insight cells in 2×2, separated only by rules
   — no cards. One of them carries the ochre marker behind a single phrase.
10. **Where your money lives**: ledger rows — rank in 10.5px muted, name,
   `19 payments · 8.7% of spend` in muted, amount right in 12.5px mono.
11. **Trust checks**: rows with a 14px green tick and a one-line detail in muted.

**Content.** Every number, label, count, percentage and hex comes from
`month.json`. Use them verbatim: `₦237,394.09`, `₦215,972.25`, `₦21,421.84`,
`₦77,461.25`, `35.9%`, `74 purchases`, `9.0%`. Do not invent rows, do not
recompute shares, do not add a category that is not in the file.

**The screenshot test.** Squint at the result: exactly one stamp, one marker,
one coloured amount column, and a river that is visibly narrower at the bottom
than the top. If all pipes look the same width, the mapping is wrong.

---

## §2 — Landing screen (second message, same file)

Add a second page, same design system, named `S01 Landing / mobile`. The landing
column caps at 1080px on desktop; on a phone it is one column, edge to edge.

Top to bottom: 56px header with the receipt logo and `◇ Runs on your phone` on
the right. Then an uppercase tracked eyebrow `NO SIGN-UP · NO BVN · NO UPLOAD`.
Then the hero question `Where did the money actually go?` in Fraunces 44px with
the ochre marker behind the word `actually`. Then one 15px paragraph of body
copy from `onboarding.lede`, max 46 characters per line. Then a primary button
`See a real month →` beside a muted caption `Nov 2026 · OPay + GTBank`, and a
1px rule under them. Then a stat trio `0 files` · `100% on-device` · `₦0 cost`
separated by vertical rules.

Then a sunken `#EDE6D8` well containing: uppercase label `STEP 1 — DROP THE
EVIDENCE`, a dashed 2px drop zone with a paper icon, the words `Drop PDFs`, a
`Choose files` button, then bank chips `OPay` `GTBank` `UBA` `+ more`, and a
one-line footnote `Airplane mode and it still works.`

Close with a section labelled `THE RECEIPT`: a `receipt-edge` card (torn bottom
edge) listing the three rows from `onboarding.receipt` on 1px rules, amounts
right in mono and red, with the ochre marker behind the second `−₦500.00`. Under
it, two muted captions side by side: `Self-transfers cancelled` and
`Charges exposed`.

---

## §3 — Drift corrections (send if any of these appear)

- **Dark or navy background appeared.** Set the canvas to `#F6F1E7`. This is a
  paper document, not a dark-mode dashboard.
- **Cards everywhere.** Remove the card backgrounds. Lists are rows separated
  by 1px `#D9CFBC` rules; grouping comes from `#EDE6D8` wells, not borders.
- **Big rounded corners.** Maximum radius 10px on cards, 16px on the sheet,
  6px on buttons. Paper has corners.
- **Rainbow category colours.** Only the 12 hexes in `month.json`, and the tail
  of the list must be duller than the head.
- **Gradient pipes.** The river is flat 12% ink with a 1px strong-rule edge. No
  gradient, no glow, no shadow along the river.
- **Equal-width pipes.** Pipe thickness = slice share of outflow. School & fees
  is ~4× Food & groceries. The river must end visibly thin.
- **Bold amounts.** Amounts are mono 500 weight, never `font-weight: 700`.
- **Invented figures.** Re-read `month.json`; every number is already there.
