# Handoff bundle

Everything Figma Make needs, and nothing it can break.

| File | What it is | Attach to Make? |
| --- | --- | --- |
| `../design.md` | The full spec: palette, type ramp, screens, motion, voice. | **Yes** |
| `tokens.css` | The same palette and type ramp as real CSS, plus the five signature motifs. | **Yes** |
| `month.json` | The demo month's real numbers, with both kobo integers and printed strings. | **Yes** |
| `figma-make-prompt.md` | The prompt to paste, plus drift corrections. | Paste, don't attach |
| `prompts-short.md` | The same prompts split into four blocks, each under 2,000 characters. **Use this one.** | Paste, don't attach |

---

## Do this, in order

1. **New Make file** → paste **§1** of `figma-make-prompt.md` → attach the three
   files above.
2. Look at the first frame. Send **§3** (drift corrections) with the specific
   lines that are wrong, not the whole list.
3. Send **§2** for the landing page once the report is right.
4. In Figma, name frames `S05 Report / By category / mobile` — screen, state,
   width. Never leave `Frame 42`.
5. Publish the Make result to a Figma file, then hand *that file* to whoever
   builds the UI, alongside `design.md` §16.1 (the component set and variables
   list).

Do not attempt to generate all thirteen screens. Make degrades on quantity.
Six frames and one component set is the whole job:

`S01 Landing` · `S05 Report / category` · `S06 Report / by hour` ·
`S08 Slice sheet` · `S10 AI panel / results` · `S11 Share card`

---

## What not to hand off

These are code, not design. Prototype them, don't ask Make to build them.

- PDF parsing, self-transfer matching, kobo arithmetic.
- The share card's canvas renderer (`canvas.toDataURL`) — design the frame,
  build it in code.
- The privacy toggle's substitution of `₦` for `%`. Make can draw the two
  states; it cannot compute them.
- The AI request itself.

---

## One privacy note

`month.json` uses the demo month exactly as it ships — including the real
counterparty names (`Ronke Bobola`, `Remita Checkout`) that give the receipt its
texture. If you would rather not put those in a cloud file, find-and-replace
them with fakes first; the numbers and layout are unaffected.

---

## How to check the Make output against this app

Open the live app on the same phone, at the same width, beside the Make frame.

1. Is there exactly one rotated stamp and one ochre marker? More than one means
   the motif became decoration.
2. Does every row sit on a 1px rule with a right-aligned mono amount?
3. Does the river visibly narrow from `₦237,394.09` down to `₦21,421.84`? If
   the pipes are near-equal, the width mapping is wrong.
4. Any navy, violet, neon mint, blur or 3-deep translucency? Reject the frame.
5. At 320px wide — not the frame width — does anything scroll sideways? Reject
   the frame.
6. Screenshot both, blur them to 8px, and compare: the grey shapes should
   match. If the Make frame reads as "cards on a page" and the app as "a
   statement", the rules were dropped.
