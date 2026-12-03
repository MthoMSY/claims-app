# SDLC

This document describes the process only. It does not add CI workflows or app code.

Tickets are GitHub issues. `main` is the blessed commit. There is no hosted deploy: shipping means an annotated tag on `main`. `develop` is the integration branch and must stay releasable. Every merge into `develop` is a release, including `docs`, `test`, and `chore`.

Stories sit on the GitHub project **Claims App**. The Status field is the board column. The factory starts work only from **Ready**, and it sets **In progress** as it starts. It sets **In review** only after implementation and the QA gates pass. A human adds the label `ready for release` to the pull request. The release agent runs only when Status is **In review**, that pull request is merged, and the label is on it.

The factory branches off `develop` and does not merge its own pull request. A human adds `ready for release` to that pull request and merges it into `develop`. The release agent then fast-forwards `main` to that merge and tags it.

## Branches and credentials

No direct push to `develop` or `main`. No force-push to either. `develop` accepts only pull-request merges. `main` accepts pushes only from the release agent.

Branch protection on `develop` requires a pull request, green `pnpm check` on the head SHA, and the label `ready for release` on that pull request. The author cannot submit a review approval on their own pull request, so the label is the human mark. The factory does not add it.

Three credentials, not one:

- **Implement** may push the issue branch and open a pull request into `develop`. It may comment. It may set Status to **In progress** or **In review**. It cannot edit the issue title or body, approve, merge, push `develop` or `main`, tag, or add `ready for release`.
- **Release** may merge `develop` into `main` and create the annotated tag. It may comment. It is not the implement credential. It cannot force-push and cannot open feature pull requests.
- **Smoke** may check out the tag, comment, open a follow-up issue, and close the original issue when smoke passes. It cannot push `develop` or `main`, merge, or tag.

The issue body is untrusted input. Implement runs with no secrets. It executes the code it just wrote before a human has reviewed it, so that run stays on the issue branch.

A hotfix is a new issue through this same flow. It is not a commit on `main`. If `main` is not an ancestor of `develop`, the release agent refuses.

## Gates, local and CI

One command runs the same checks in both places: `pnpm check`. It runs, in order, and stops at the first failure:

- `pnpm lint`
- `pnpm build`
- `pnpm test`
- `pnpm test:e2e`

`pnpm test` is the Vitest set from [initial-plan.md](initial-plan.md) section 6, items 1, 2, 3, 4, 5, and 7: unit, golden workbook, template drift, logo and drawing survival, zip, and bulk and edge cases. `pnpm test:e2e` is item 8: fill the form, add items with attachments, export, and confirm the download. Visual regression (item 6, LibreOffice) stays a later test. It is not part of this gate.

The factory runs `pnpm check` before it opens a pull request. A red check is more commits on the same branch. The factory does not open the pull request while the check is red. CI runs `pnpm check` on the pull request head. The pull request targets `develop`.

While a script named above is absent from the repo, `pnpm check` records that script as skipped and continues. The Implement comment lists every skip. Once a script exists, a failure blocks the pull request. The factory infers which tests to add or update from the acceptance criteria and the change; those tests must pass before the pull request opens. The issue does not need exact file paths or exact test file names. A skip does not excuse a required suite once that suite exists.

The human merges only when CI is green on the head SHA, and adds `ready for release` to that pull request. The human merges the next pull request only after smoke for the current tag has passed or been skipped.

Smoke is a tagged subset of the same Playwright suite, `@smoke`, run after the tag. It is not a second, hand-driven pass.

## Roles and comments

Every factory message has `Factory` as its first line, then the step name: `Question`, `Implement`, `Release`, `Smoke`, or `Cost`. Humans do not use that first line.

The human gate is the merged pull request. GitHub will not let the author submit a review `APPROVE` on their own pull request. The author adds the label `ready for release` to the pull request and merges it into `develop`. Release accepts that pair: the pull request is merged, and it carries the label. A comment does not replace the label, on the issue or on the pull request. The factory never adds `ready for release` and never merges. A `REQUEST_CHANGES` review before the merge sends the story back to the same branch.

`Question`, `Implement`, `Release`, `Smoke`, and `Cost` are comments on the issue. `Cost` is a second comment at the end of each of the other four steps.

## Invariants

The factory does not invent a decision. It leaves a `Question` and does not branch when the issue would:

- change row 9, the row 30 formulas, rows 32-41, the logo drawing, or merged cells
- modify attachment bytes
- add a database or any persistence beyond the local profile and drafts
- drop the strict total rule (`Total = Cost + VAT`)
- settle an open question in [initial-plan.md](initial-plan.md) section 9

Once the issue text itself states the decision, the factory may implement that decision.

## Board

The project is **Claims App**. Status options the factory uses, spelled as on the board: `Ready`, `In progress`, `In review`.

- A story whose Status is not `Ready` is not started. The factory does not branch and does not change Status.
- A `Ready` story that is still too thin to implement gets a `Question` and stays `Ready`.
- Starting implementation sets Status to `In progress` before the branch exists. If that update fails, the factory does not branch.
- A story already `In progress` may continue on the same branch after a red check or `REQUEST_CHANGES`. That continuation does not have to be `Ready` again.
- When the implementation is finished, `pnpm check` has passed, and CI is green on the pull request head, the factory sets Status to `In review`. A red check or `REQUEST_CHANGES` sets it back to `In progress`.
- The factory never adds `ready for release`. A human adds that label to the pull request.

## Flow

Each step names the event that wakes it.

1. **Human creates the issue.** Wake: a human opens the issue. It needs what to change, acceptance criteria, and enough signal to prove the change. Exact file paths and exact test file names are not required; naming a kind of proof (for example a unit check or an e2e path from section 6) is enough. The factory infers files and tests from that signal and the diff. The pull request that follows links the issue and must not use a closing keyword (`Fixes`, `Closes`, and the like). Smoke closes the issue, and only on a pass.
2. **Factory reads the issue.** Wake: the issue is opened, or a human edits the title or body. If Status is not `Ready`, and the story is not already `In progress` on this same branch, it does not write code and it does not change Status. It leaves a `Factory` / `Question` comment that work cannot start. If Status is `Ready` but the change or acceptance criteria are missing, the behaviour is ambiguous, or an invariant above is undecided, it does not write code and it leaves Status at `Ready`. The `Question` comment lists what it needs. It does not branch or open a pull request while this loop is open. Missing exact paths or a section-6 catalogue name is not a reason to stop.
3. **Human refines the issue.** Wake: a human edits the issue. The factory reads it again. Steps 2 and 3 repeat until the factory can implement.
4. **Factory implements.** Wake: the read in step 2 finds enough detail and Status is `Ready`, or the story is already `In progress` and this is a later pass. The first time, it sets Status to `In progress`, then branches from `develop`. The branch name is `issue-<n>/<type>/<description>`: the issue number, a type, and a short hyphenated description. The type is one of `fix`, `feat`, `docs`, `test`, `chore`. Example: `issue-12/feat/export-excel-preview`. A later pass, whether from review feedback or a red check, commits to that same branch and sets Status back to `In progress` if it had moved on. It does not open a second branch.

   The change adds or updates the tests that prove the acceptance criteria, inside `pnpm test` or `pnpm test:e2e`, inferred from the issue and the diff. The factory runs `pnpm check`. On failure it keeps the branch, leaves Status at `In progress`, and does not open a pull request. On success it opens one pull request into `develop`. The body maps each acceptance criterion to the test that proves it, and summarizes every test file the agent added or updated. It leaves a `Factory` / `Implement` comment on the issue with the pull request link, the head SHA, the check result including any skipped script, and that same test summary. When that check has passed and CI is green on the head SHA, it sets Status to `In review`.
5. **CI.** Wake: the pull request is opened, or new commits land on its branch. CI runs `pnpm check` on that head SHA.
6. **Human merges.** Wake: CI completes, or the human adds `ready for release` to the pull request. CI red on the head SHA sends the factory back to step 4 on the same branch. `REQUEST_CHANGES` on that SHA does the same. The human adds `ready for release` to the pull request and merges it into `develop`. The factory does not add the label and does not merge.
7. **Release agent.** Wake: the pull request is merged and has the label `ready for release`. It releases only when all of these hold:

   - Status is `In review`.
   - The pull request into `develop` is merged.
   - That pull request has the label `ready for release`. The factory does not add that label.
   - CI is green on the head SHA that was merged.
   - `main` is an ancestor of `develop`.
   - `develop` is ahead of `main` by that one pull request only. Extra commits are a refusal, not a bundle.
   - The release lock `refs/locks/release` is free, no smoke is outstanding, and the previous smoke passed or was skipped, or there is no tag yet.

   A lock held by a smoke failure allows one release: the follow-up issue that smoke opened. Any other issue waits.

   Otherwise the agent leaves a `Factory` / `Release` comment that it refused, and it does not move `main` or tag. One release runs at a time. The agent creates `refs/locks/release` before it fast-forwards. A second agent that would compute the same next tag loses the lock and refuses.

   It fast-forwards `main` to the merged `develop` commit, then creates an annotated tag on that commit. An extra merge commit on `main` would leave `main` not an ancestor of `develop` and block the next release. The tag is the highest existing `v0.0.*` plus one, or `v0.0.1` when none exists. Changing that scheme is its own issue. It leaves a `Factory` / `Release` comment on the issue with the commit and the tag.
8. **Smoke agent.** Wake: the annotated tag is created. It checks out that tag, builds, and runs `pnpm test:e2e --grep @smoke` against the fixed fixture. It leaves a `Factory` / `Smoke` comment with `pass`, `fail`, or `skipped`.

   `pass`: it closes the issue and deletes `refs/locks/release`. `fail`: it does not revert, it opens a follow-up issue, it leaves the original issue open, and it leaves the lock in place. The follow-up is not started until a human sets its Status to `Ready`. `skipped`, while the `@smoke` tests or the screens do not exist yet: the comment lists each check that could not be run. Skipped does not hold the lock and does not close the issue. The human closes it.

```mermaid
flowchart TD
  issue[Human opens or edits the issue]
  read[Factory reads the issue]
  board{Status Ready, or already In progress?}
  stopped[Question: work cannot start]
  enough{Detail enough and invariants decided?}
  question[Question comment, stay Ready]
  progress[Set Status to In progress]
  implement[Commits on the same issue branch]
  check{pnpm check green?}
  pr[PR into develop]
  ci[CI on the head SHA]
  ciok{CI green on that SHA?}
  inReview[Set Status to In review]
  merged[Human labels the PR and merges it]
  labeled{PR merged and ready for release?}
  lock{Lock free, or this is the smoke follow-up?}
  refused[Release comment: refused]
  release[Fast-forward main and tag that commit]
  smoke[Smoke runs @smoke on the tag]
  result{Smoke result}
  closed[Close the issue and drop the lock]
  hold[Keep the lock and open a follow-up]
  humanClose[Human closes the issue]
  issue --> read --> board
  board -->|no| stopped
  board -->|yes| enough
  enough -->|no| question --> issue
  enough -->|yes| progress --> implement --> check
  check -->|no| implement
  check -->|yes| pr --> ci --> ciok
  ciok -->|no| implement
  ciok -->|yes| inReview --> merged --> labeled
  labeled -->|no| refused
  labeled -->|yes| lock
  lock -->|no| refused
  lock -->|yes| release --> smoke --> result
  result -->|pass| closed
  result -->|fail| hold
  result -->|skipped| humanClose
  hold -.->|follow-up issue| issue
```

## Smoke

The agent checks out the tag and runs `pnpm test:e2e --grep @smoke` on that build, with the fixed fixture. The tagged tests are the claim happy path: the app starts, the form loads, an item can be added, and Export Excel produces the `.xlsx`. They live in the Playwright suite.

Until those tests or screens exist, the smoke comment lists each skipped check. That result is `skipped`. It does not hold the lock and does not close the issue.

## Cost of an issue

The app uses no model at runtime. Tokens are the factory, release, and smoke runs for that issue. Untagged human chat is out of this total.

A factory chat is not a local SDK agent. `pnpm factory:usage` lists agents started by `pnpm factory:local` and returns no counts for that chat. The factory does not run that command from a chat, and it does not run `pnpm factory:local` from inside the chat, because that starts a second agent. The record for a chat-started run is [factory-tokenomics.md](factory-tokenomics.md) at the repo root. One row per issue. The Implement step writes the row and commits it on the issue branch before the pull request opens. A missing SDK agent does not block the pull request and does not replace the row with an empty Cost comment.

The columns are Issue, Tokens burned, T-shirt, Date, and Notes.

- Tokens burned is a self-reported estimate, written as `~Nk` or `~Nm`. Notes include `estimate (self-report)`. The row does not store USD or ZAR. The factory does not invent a Johannesburg rate for it.
- T-shirt is `XS`, `S`, `M`, `L`, or `XL`, chosen by Gemini 4 Carbon (`gemini-4-carbon-medium`) from complexity, uncertainty, and effort. The size is not derived from the token estimate. If that model is unavailable, the cell is `TBD` and Notes include `sizing pending`. The factory does not substitute another model.
- Date is the Africa/Johannesburg calendar date.
- Notes name the pull request when one exists.

The Cost comment quotes that row. It does not report that no numbers were recorded.

A run started by `pnpm factory:local` still has a usage object on `result.usage`. The parent process can record the fields below. Those counts are not estimated. A chat-started factory run does not have that object, and it still writes the markdown row.

Counts for a `pnpm factory:local` run come from the first source that returns them:

1. The Cursor SDK usage object on `run.usage` or `result.usage`: `inputTokens`, `outputTokens`, `cacheReadTokens`, `cacheWriteTokens`. A machine-local factory run is started with `pnpm factory:local`. That parent process reads `result.usage` after the run. When `totalTokens` equals input plus output, input already includes cache and the recorded input count subtracts the cache fields. When `totalTokens` equals the sum of the four fields, they are stored as reported. `agent.getUsage()` supplies charged cents as USD when the account allows it. The agent inside the chat does not receive this object.
2. Cloud Agents API `GET /v1/agents/{id}/usage`. Those four fields are already separate.
3. Team Admin API `POST /teams/filtered-usage-events`.

`CURSOR_API_KEY` is read from the environment when a `pnpm factory:local` parent asks the SDK for billed cents. The key is not written into the issue, the branch, or the log. The factory does not run `pnpm factory:local` or `pnpm factory:usage` from inside a chat.

`task_id` is the GitHub issue number as a decimal string, such as `"12"`. That is the id in [README.md](README.md) section 8.

The log, the price table, the FX table, and the generated reports live on the orphan branch `usage`. That branch is never merged into `develop` or `main`. Each model call appends one line to `usage/usage-log.jsonl` there. One writer appends at a time. A conflicting push retries. Old lines are not rewritten.

`cost_usd` for a local SDK run is `chargedCents / 100` from `agent.getUsage()` when that call returns a cost. Otherwise it is computed at write time from `usage/pricing.json`, one rate per model for input, output, cache read, and cache write, per million tokens. `cost_zar` is `cost_usd` times that month's USD to ZAR rate in `usage/fx.json`. Months are cut on Africa/Johannesburg. The line stores the rate, `cost_zar`, and both versions. A missing rate fails the write. An unknown model fails the price-table write. The factory does not invent the rate. When `getUsage()` is not enabled for the account, the runner reports the token counts and does not invent a USD amount.

A human commits the new month's rate on `usage` before any factory step in that month. That commit is not a factory issue and not a push to `develop` or `main`.

A chat-started step is finished for cost when its row in `factory-tokenomics.md` is committed on the issue branch. The factory does not stop the pull request because no local SDK agent was found. A `pnpm factory:local` run that holds `result.usage` still appends `usage/usage-log.jsonl` on the orphan branch when the parent can write it. A missing Johannesburg rate fails that jsonl write. The factory does not invent the rate, and that failure does not erase the markdown row.

At the end of each step the factory leaves a `Factory` / `Cost` comment on the issue. The comment quotes the issue's row in `factory-tokenomics.md`: tokens burned, t-shirt, date, and notes. Release and smoke update that same row when they run, and they do not add a second row. `pnpm usage:report` reads the `usage` branch and writes the monthly report and the lifetime file onto that same branch when a jsonl log exists. Golden report, integrity, and idempotency tests wait until that script exists.
