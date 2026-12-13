import { buildDemo } from "./src/core/demo"
import { toMonthView } from "./src/core/monthView"
import demo from "./src/month.json"

const view = toMonthView(buildDemo())
const expected = demo as unknown as ReturnType<typeof toMonthView>

let failures = 0
function cmp(label: string, got: unknown, want: unknown) {
  const a = JSON.stringify(got)
  const b = JSON.stringify(want)
  if (a !== b) {
    failures += 1
    console.log(`\nDIFF ${label}`)
    console.log(`  got      ${a}`)
    console.log(`  expected ${b}`)
  } else {
    console.log(`ok   ${label}`)
  }
}

cmp("meta", view.meta, expected.meta)
cmp("totals", view.totals, expected.totals)
cmp("verdict", view.verdict, expected.verdict)
cmp("categories", view.categories, expected.categories)
cmp("people", view.people, expected.people)
cmp("peopleTail", view.peopleTail, expected.peopleTail)
cmp("time", view.time, expected.time)
cmp("behaviour", view.behaviour, expected.behaviour)
cmp("residual", view.residual, expected.residual)
cmp("checks", view.checks, expected.checks)
cmp("onboarding", view.onboarding, expected.onboarding)

const sum = view.categories.reduce((total, category) => total + category.kobo, 0)
console.log(
  `\ncategory sum ${sum} vs outflow ${view.totals.outflow.kobo} (${sum === view.totals.outflow.kobo ? "exact" : "MISMATCH"})`,
)
console.log(
  `micro ${view.behaviour.micro.count} txns, ${view.behaviour.micro.text}, ${view.behaviour.micro.pct}%`,
)
console.log(`failures: ${failures}`)
