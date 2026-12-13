# Copy-paste prompts (each under 2,000 characters)

Attach **`tokens.css`**, **`month.json`** and **`design.md`** to the Make file
once, then send these in order. Each block is self-contained and safe to paste
alone; character counts are at the end.

---

## P1 — the report (send first)

```text
Build a responsive web page for Owomida: a post-mortem of one month of your own bank statements. Money flows down; the river narrows as it drains. Mobile-first, fluid from 320px, column capped at 720px. The system is in tokens.css; the numbers are in month.json.

Never: dark backgrounds, gradients, glow, blur, glass, neon mint or cyan, emoji, sparkle icons, "AI-powered" copy, rounded-3xl cards, shadows except the sheet, bold numbers.

Colour: paper #F6F1E7, ink #14130F, secondary #5A554A, muted #8A8273 metadata only, 1px rules #D9CFBC, green #1C6B43 only for money kept, red #B4341F only for money gone, ochre #E8B23A only behind text. Fraunces 600 headlines, Inter UI, IBM Plex Mono tabular for amounts.

Structure:
1. Sticky 56px header on paper, 1px bottom rule: receipt logo, wordmark Owo in Inter 600 plus mida in green; right: AI pill, "N exact" toggle, Export.
2. Pills: By category (selected), By hour, By person.
3. Chips: OPay 67 rows, GTBank 19 rows, 1 Nov to 9 Dec.
4. THE VERDICT stamp: 2px red border, paper fill, rotated -2.5deg, 11px tracked uppercase label, sentence in Fraunces 30px. Only rotated element.
5. Stat trio on vertical 1px rules, naira signs, 11px uppercase above 22px mono: CAME IN 221,050.00, LEFT 215,972.25, STILL YOURS 21,421.84.
6. Pool: EVERYTHING THAT CAME IN, 237,394.09 in 34px mono, then a 6px ink bar.
7. River: 56px rail, 32px pipe band, content. Rows 88px, no gaps. Rail holds a tapered quadrilateral from the balance before to the balance after: flat rgba(20,19,15,0.12), 1px #BDB29C edge, so it reads as one narrowing body of water. Pipe stroke thickness equals the slice's share of outflow, clamped 3-52px, in the slice hex from month.json, with a lighter centre line. Content: 13px label, 10.5px muted count, amount right in 16px mono on a 1px bottom rule. Top three slices saturated, tail 20% duller. Rows tappable, 44px.

Squint test: one stamp, one marker, one coloured amount column, pipes thicker at the top than the bottom.
```

---

## P2 — the rest of the report (same file, second message)

```text
Continue the Owomida report page. Add these below the river, using month.json.

9. STILL YOURS block: 12% green tint, 1px green border, 21,421.84 in 22px green mono, "9.0% of the pool" beside it, then three residual rows in 10.5px muted on hairlines: GTBank closing 11,124.34, OPay OWealth 4,996.46, OPay Spend and Save 5,301.04.
10. WHAT THE NUMBERS SAY: four cells in 2x2, separated only by rules, no cards. Each has a short headline and one line of muted detail. Put the ochre marker behind exactly one phrase in the whole page, here: "74 purchases under 5,000".
11. WHERE YOUR MONEY LIVES: ledger rows. Rank in 10.5px muted, name, "19 payments, 8.7% of spend" in muted, amount right in 12.5px mono. Rows: Remita Checkout 73,461.25; Adewuyi Abdulwajeed Adelaja 40,000.00; Unlabelled / POS 18,751.00; then "33 others" 52,480.00.
12. TRUST CHECKS: four rows, each a 14px green tick, a 13px label and a muted detail: OPay totals, GTBank running balance, Self-transfers removed, Pool arithmetic.
13. Footer: 11px muted, "Your statement never leaves this device."

Rules: no card backgrounds anywhere in 9 to 12, grouping comes from 1px rules and the one green tint. Do not bold amounts, do not recolour the tail rows, do not add icons beyond the tick. Every figure above is already in month.json; do not recompute or invent.

Also make By hour and By person variants of the same page by swapping the river rows and the trailing list only. Keep the header, stamp, stat trio and pool identical in all three.
```

---

## P3 — the landing page (same file, third message)

```text
Add a landing page, same design system, column capped at 1080px on desktop.

Top to bottom: 56px header with the receipt logo on the left and "Runs on your phone" in muted on the right, 1px bottom rule. Then an 11px tracked uppercase eyebrow: NO SIGN-UP, NO BVN, NO UPLOAD. Then the hero question "Where did the money actually go?" in Fraunces 44px, with the ochre marker behind the word "actually". Then one 15px paragraph in secondary, max 46 characters per line: "Drop the PDFs from every account you own. They are read on this device and never uploaded." Then a primary button "See a real month" beside a muted caption "Nov 2026, OPay + GTBank", then a 1px rule. Then a stat trio split by vertical rules: 0 files, 100% on-device, N0 cost.

Then a sunken #EDE6D8 well: uppercase label STEP 1, DROP THE EVIDENCE; a 2px dashed drop zone with a paper icon, the words "Drop PDFs", a "Choose files" button; bank chips OPay, GTBank, UBA, "+ more"; one muted line "Airplane mode and it still works."

Close with a section labelled THE RECEIPT: a card with a torn 6px zig-zag bottom edge, listing three rows on hairlines, amounts right in red mono: 16 Nov POS RONKE BOBOLA -500.00; 17 Nov POS RONKE BOBOLA -500.00; 13 Nov akara -1,000.00. Put the marker behind the second -500.00. Under the card, two muted captions side by side: "Self-transfers cancelled" and "Charges exposed".

No dark mode, no hero image, no illustration, no gradient. The hero question is the only large type on the page.
```

---

## P4 — fixes (send only if it drifts)

```text
Corrections. Apply these exactly and change nothing else.

1. Background is paper #F6F1E7. There is no dark mode and no navy anywhere.
2. Remove card backgrounds. Lists are rows separated by 1px #D9CFBC rules; grouping is a #EDE6D8 well, never a border.
3. Maximum radius: 10px cards, 16px sheet, 6px buttons. Paper has corners.
4. Only the 12 category hexes in month.json. The bottom of the list must be visibly duller than the top.
5. The river is flat 12% ink with a 1px #BDB29C edge. No gradient, no glow, no shadow along it.
6. Pipe thickness equals share of outflow. School and fees is about 4x Food and groceries. The river must end thin, near 9%.
7. Amounts are mono 500 weight. Never 700, never letter-spaced.
8. Every number comes from month.json. Do not recompute shares or add rows.
9. Nothing gets a fixed pixel width. This is a responsive page: fluid from 320px up, report column capped at 720px, never scrolling sideways.
```

---

## Character counts

| Block | Characters |
| --- | ---: |
| P1 | 1,983 |
| P2 | 1,504 |
| P3 | 1,488 |
| P4 | 936 |

All four fit a 2,000-character box, with 17 characters spare on P1. If Make
refuses it, delete the final `Squint test` line; the same rule is in
`design.md` §16.4 and `handoff/README.md`.

Make carries the file between messages, so P1 → P2 → P3 builds one screen, not
three. If you only have one prompt box, send P1; it produces a complete,
presentable page on its own.
