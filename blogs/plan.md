# The diff stays mine

A series about building the claims app with a software factory, and staying able to explain the implementation.

The factory implements a story. I keep the decisions, I read the change, and I publish what it cost. A post that cannot name the invariant it touched is a post where that understanding slipped.

Issues 1 and 3 shipped before the `usage` branch existed. Their token totals stay blank. Later posts quote a runner usage object when one exists. They do not estimate.

## What every post carries

**The invariant.** The factory asks when a decision is open. Row 9, the row 30 formulas, the logo, merged cells, attachment bytes, a database, and the strict total rule stay as they are unless the issue text itself contains `Decision:`.

**What I checked.** The factory's definition of done is a named test from the plan in the README: schema, golden workbook, template drift, logo survival, zip hashes, bulk edges, Playwright. Mine is the part I can point at. I can find the code that writes cell `B3`. I opened the `.xlsx` when there is one. I know why the golden total is 194.4 when `Mtho_01.xlsx` says 169.4.

**What it cost.** Counts come from the runner's usage object: input, output, cache read, cache write, USD, and ZAR, on the orphan `usage` branch. No usage object means the cost line says the run was not recorded. Untagged chats, including the sessions where I learned the code, stay outside that total. That gap is the cost of keeping the understanding, and each post names it.

Each post ends with this box.

| | |
|---|---|
| Issue | number and title |
| Factory tokens | input, output, cache read, cache write |
| This story | USD and ZAR |
| Lifetime so far | USD and ZAR, factory runs only |
| Understanding | one sentence I could say without the agent open |
| Not recorded | what the official log leaves out |

## Posts in this folder

These four are written from the repo as it stands: the plan in the README, the factory rules in `sdlc.md`, the client shell from issue 3, and the preview gate in `claim_add_flow.md`. The generator, the form, and the usage log are still ahead.

1. [The rule](01-the-rule.md). The claim, the release rule, and the undercount.
2. [The spreadsheet is the specification](02-the-spreadsheet-is-the-specification.md). The cell map, the strict total, and the questions left open.
3. [A factory that asks](03-a-factory-that-asks.md). The board, the three credentials, and what issue 3 actually shipped.
4. [The preview gate](04-the-preview-gate.md). Export, approve, then zip. Written before the form exists.

## Posts that wait

Each later post uses one shape: what the issue demanded, what I had to understand before it was Ready, what the diff did, what I opened and ran, what the factory asked or got wrong, then the cost box.

5. **The ledger.** When the `usage` branch, `pricing.json`, `fx.json`, and `pnpm usage:report` exist. The Johannesburg month cut, a missing rate stopping the step, and a log with counts and ids. Issue 3 is the hole: the plan said usage would be wired from the first task, and it was not.
6. **The pure generator.** `generateClaimPackage` fills `fixtures/mtho_01`, keeps the logo, and zips two attachments whose bytes hash to the upload. The post is the workbook opened in Excel.
7. **The form and the locked export.** Profile, items, the strict total blocking export, the in-app grid as a view of the file, then the zip. Name the function that writes each header cell.
8. **A month of the ledger.** The first `YYYY-MM` report: tokens, USD, ZAR, the five most expensive issues, and which of those I can still explain.

## How a post gets written

Write it in the same week as `ready for release`, from the issue, the diff, and the Cost comment. Before the label, five sentences in my own words: what changed, which invariant it touches, which test proves it, what I looked at, and what I will still not let the factory decide. The post is that note plus the cost line.
