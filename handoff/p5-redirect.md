# P5 — redirect (for the Make file that produced 3D tanks)

Paste this into the existing Make conversation. Use it when the output has turned
the river into literal water tanks, or added screens that are not in the spec.

```text
Stop and correct the metaphor. This is not a 3D water system; it is a single vertical river on paper.

Delete these components and every reference to them: HundredStory, LeakCompare, MultiMonthCascade, CuboidTankSvg, StorexTankSvg, and the multi-column grid in MoneyRoute/MoneyCurrent. Remove all SVG gradients, drop-shadows and 3D shading (trestles, flanges, bolts, ripples, splash rings, lids). If a shape needs a light source, it is wrong.

Rebuild the river as one vertical column, full width of the 720px report column, mobile first:
- One row per category from month.json, 88px tall, no grid, no columns, no gaps.
- A 56px rail on the left. In it, one tapered quadrilateral per row, running from the pool percentage before that slice to the percentage after. Flat fill rgba(20,19,15,0.12), 1px #BDB29C edge. No gradient.
- A 32px band beside it. Pipe stroke width equals that slice's share of outflow, clamped 3-52px, flat slice hex, one lighter centre line.
- Content: 13px label, 10.5px muted count, amount right in 16px mono on a 1px bottom rule.
- The column starts at 100% of the pool and ends at 9.0%, visibly thinner. If any two pipes look equal, the mapping is wrong.

Rename Owomida? to Owomida in the title, header, footer and aria-label. No question mark anywhere.

Delete the "out of every 100, how much did you keep?" guessing game, and delete every month except November 2026. Population stays month.json only; no invented figures.

Keep: tokens, the stamp, stat trio, remaining block, insights, people, trust checks, slice sheet. The sheet must list real statement rows on 1px rules, not a single share bar.
```

Character count: 1,628.
