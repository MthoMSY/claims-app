# Claims App

Automate claiming process.

- Use the excel/google spreadsheet to generate a simple form that will capture a claim.

- Should be able to handle bulk claims.

- Each claim item requires an attachment, i.e. proof in the form of an invoice/slip.

- After filling the form you should be able to export to excel/google spreadsheet and essentialy the filled out form of the template should be the output. The user can then take that excel and send an email to claim.

- Output is an Excel preview of the filled template first. After that preview is approved, Generate Claim packages the workbook and the attachments as a zip.

- This will be built using GenAI and a human in the loop i.e. software engineer. 

- A software factory will be built to execute on tasks as they are created and scoped.

- Need to figure out a good way to test the work. 

- App will use local storage to try and store things like name, title, etc to try and not make user repeat themselves next time they fill out the claims form.

# Claims App: Initial Plan

## 1. Goal

Automate the expense claim process. The user fills in a web form (one or many claim items, each with an attachment) and exports a **zip** containing:

- the filled-out `Expense_Claim_Template.xlsx` (the form itself is the output), and
- the original attachments (invoices / slips), unmodified.

The user then emails the zip's contents. After approval, the attachments are sent with the claim. No database. Some frontend state (profile and drafts).

## 2. Decisions so far

| Topic | Decision |
|---|---|
| Output | Zip: filled xlsx + `attachments/` folder. Attachments are **not** embedded in the xlsx. |
| Template | Used as-is. Row 9 (finance codes) and the totals-row formulas are **not modified** until finance says otherwise. |
| Backend | Stateless API. Receives multipart form data, returns a zip, stores nothing. |
| Persistence | Profile in localStorage. Drafts (including files) in IndexedDB. |
| Language | TypeScript end to end, with one shared Zod schema. |
| Total validation | **Strict:** `Total = Cost + VAT` (to the cent). A mismatch blocks export. |
| Ref column (`A`) | Optional. |
| Category (`G`-`N`) | Optional. Written only when chosen. |
| Test fixture | `Mtho_01.xlsx` is the first golden example. Its Total (169.4) does not equal Cost + VAT (194.4), so the golden fixture uses 194.4. |

## 3. Template map (`Sheet1`)

**Header**

| Cell | Field | Source |
|---|---|---|
| `B3` | Name | profile |
| `B4` | Position | profile |
| `B5` | Project | profile / claim |
| `B6` | Date | defaults to today |
| `B7` | Reference | optional |
| `C32` | Line manager | profile (template default: Steve Riley) |

**Item rows 11-29 (19 rows per form)**

| Col | Field | Required |
|---|---|---|
| A | Ref | no |
| B | Date (`d mmmm yyyy`) | yes |
| C | Description / business reason | yes |
| D | Cost (excl. VAT) | yes |
| E | VAT | yes (0 allowed) |
| F | Total (= D + E) | auto-calculated |
| G-N | Category amount (Travel SA, Travel overseas, Subsistence, Accommodation, Business Entertainment, Stationery, Telephone, Other) | no |
| O | Chargeable Y/N | no |
| P | Project | no |
| Q | Costing month (`mmmmyyyy`) | no |
| R | Comments (defaults to the project name) | no |

**Do not touch:** row 9, row 30 formulas, rows 32-41 signature blocks, logo drawing, merged cells.

## 4. Architecture

```
claims-app/
├── apps/
│   ├── web/          React + Vite
│   └── api/          Hono (Node)
├── packages/
│   ├── schema/       Zod: Profile, ClaimItem, Claim (shared)
│   └── generator/    generateClaimPackage(template, claim, files) -> zip bytes
├── templates/
│   └── Expense_Claim_Template.xlsx
└── fixtures/
    └── mtho_01/      input.json + expected output
```

- **`generator`** is a pure function with no I/O. It runs in the API now and could move into the browser later.
- **`schema`** is the single source of truth for validation, the API contract and the cell mapping.
- **Cell map:** one config file (`{ name: 'B3', ... }`). No cell addresses elsewhere in the code.

### Stack

| Layer | Choice |
|---|---|
| Monorepo | pnpm workspaces |
| Frontend | React, Vite, React Hook Form, Zod, Zustand (`persist`), `idb-keyval` |
| Backend | Node, Hono |
| Excel | Patch the template's XML (`jszip` or `xlsx-populate`) to preserve the logo drawing and styles. ExcelJS only if the round-trip test proves it safe. |
| Zip | `fflate` or `archiver` |
| Tests | Vitest, Playwright, LibreOffice headless |

## 5. Behaviour

**Frontend**
- A profile section (name, position, project, line manager), saved to localStorage and prefilled next time.
- A list of claim items. Add, remove and duplicate rows. Per item: date, description, cost, VAT, total (read-only), optional fields, attachment (required).
- Drafts survive a refresh, including attachments.
- Validation messages are inline. Export is disabled until the claim is valid.

**Backend / generator**
- Validates the payload with the shared schema, including the strict total rule.
- More than 19 items: produces several xlsx files (`_1`, `_2`, ...), 19 items each.
- Attachment names: `NN_YYYY-MM-DD_<slug>.<ext>`, where `NN` is a global item number. Names are sanitised (no path separators, no `..`, no reserved names, length capped, duplicates resolved).
- Attachment bytes are never modified.
- Limits on file count, per-file size and total size, with a warning near typical email limits (about 25 MB).
- Accepted types are checked by file content (magic bytes), not just extension. Proposed default: PDF, JPG, PNG.

**Zip layout**

```
Expense_Claim_<Name>_<YYYY-MM>.zip
├── Expense_Claim_<Name>_<YYYY-MM>.xlsx
└── attachments/
    ├── 01_2026-11-08_<slug>.pdf
    └── ...
```

## 6. Testing (the factory's definition of "done")

1. **Unit (Vitest):** schema validation, strict total rule, filename sanitising, splitting at 19 items.
2. **Golden xlsx:** `fixtures/mtho_01` input produces a workbook. Read it back and assert header cells, row 11, totals, and that row 9 and the formulas are unchanged.
3. **Template drift:** the template's labels must match the cell map. Fails if the template changes.
4. **Logo/drawing survival:** the drawing and media parts are still present in the output.
5. **Zip tests:** exact file set, SHA-256 of each attachment equals the upload, no duplicates, no path traversal, correct numbering.
6. **Visual regression:** LibreOffice headless converts the xlsx to PDF, which is rasterised and compared to a baseline.
7. **Bulk and edge cases:** 1, 19, 20 and 60 items. Large file, empty file, unsupported type, long or special-character descriptions, Total not equal to Cost + VAT.
8. **E2E (Playwright):** fill the form, add items with attachments, download the zip, unzip it, run checks 2 and 5 on it. Reload and confirm the profile and draft persist.

Every factory task must name the tests that prove it is done. The engineer reviews the diff and the visual output.

## 7. Milestones

1. **Spike:** `generateClaimPackage` fills the template from `fixtures/mtho_01` and zips it with two sample attachments. Passes tests 2, 4 and 5. Opened and checked in Excel and LibreOffice.
2. **Schema package** and strict validation (test 1).
3. **API endpoint:** multipart in, zip out, with limits and content-type checks.
4. **Frontend:** profile, item form, attachments, export.
5. **Persistence:** localStorage profile, IndexedDB drafts.
6. **Bulk:** the 19-row split, with its tests.
7. **Visual regression** and E2E in CI.
8. **Software factory:** task templates, each linked to its acceptance tests.
9. **Usage tracking:** the usage log, the monthly report generator and the lifetime total (section 8), wired into the factory from its first task so no usage goes unrecorded.

## 8. Token and cost tracking

The claims app itself uses no GenAI at runtime. The tracked total is factory, release, and smoke runs, as in [sdlc.md](sdlc.md). Untagged human chat is out of that total, so the figure is a lower bound on lifetime cost.

### Data: factory-tokenomics.md

A Cursor chat is not a local SDK agent. `pnpm factory:usage` does not see it, and the factory does not run that command from a chat. The factory writes one row per issue in `factory-tokenomics.md` at the repo root, on the issue branch, before the pull request opens.

| Column | Contents |
| --- | --- |
| Issue | GitHub issue number |
| Tokens burned | Self-reported estimate, written as `~Nk` or `~Nm`, marked `estimate (self-report)` in Notes |
| T-shirt | `XS`, `S`, `M`, `L`, or `XL` from `gemini-4-carbon-medium`, or `TBD` with `sizing pending` when that model is unavailable |
| Date | Africa/Johannesburg calendar date |
| Notes | `estimate (self-report)`, the pull request when one exists, and `sizing pending` when the t-shirt is `TBD` |

The file does not store USD or ZAR. The size is not derived from the token estimate.

### Data: an append-only usage log

`pnpm factory:local` can record the jsonl line below when the parent process holds `result.usage`. A chat-started factory run does not have that object. It still writes the markdown row. Jsonl counts are not estimated.

A `pnpm factory:local` run that holds `result.usage` appends one line to `usage/usage-log.jsonl`:

```json
{
  "ts": "2026-12-01T12:19:00+02:00",
  "task_id": "12",
  "run_id": "…",
  "model": "claude-sonnet-5-5",
  "input_tokens": 0,
  "output_tokens": 0,
  "cache_write_tokens": 0,
  "cache_read_tokens": 0,
  "cost_usd": 0.0,
  "usd_zar_rate": 0.0,
  "cost_zar": 0.0,
  "pricing_version": "2026-12",
  "fx_version": "2026-12"
}
```

- `task_id` is the GitHub issue number as a decimal string (`"12"` for issue 12).
- Token counts come from the first source that returns them for that run, and they are never estimated. The order is the Cursor SDK object on `run.usage` or `result.usage`, then Cloud Agents `GET /v1/agents/{id}/usage`, then the team Admin API `POST /teams/filtered-usage-events`. On SDK `run.usage`, `inputTokens` already includes cache tokens. The stored input count is `inputTokens` minus `cacheReadTokens` and `cacheWriteTokens`. The Cloud Agents fields are already separate. If none of the sources return counts, no log line is written. Implement has no secrets, so a source that needs an API key is not called.
- `cost_usd` is computed at write time from a versioned price table, `usage/pricing.json` (per-model rates for input, output, cache write and cache read, per million tokens). Prices change, so each record stores the `pricing_version` it was costed with, and old records are never re-priced silently.
- `cost_zar` is computed at write time: `cost_usd` multiplied by that month's USD to ZAR rate in `usage/fx.json`. The record stores `usd_zar_rate`, `cost_zar`, and `fx_version`. Months are cut on Africa/Johannesburg. A missing rate for that month fails the write. Old records are never re-converted.
- The log, `usage/pricing.json`, `usage/fx.json`, and the generated reports are committed on the orphan branch `usage`. That branch is never merged into `develop` or `main`. The log contains no prompt or response text, only counts and ids. A human commits the new month's USD to ZAR rate on `usage` before any factory step in that month.

### Reports: generated each month

A script, `pnpm usage:report`, reads the log and writes:

| File | Contents |
|---|---|
| `usage/reports/YYYY-MM.md` | The month's totals (input, output, cache tokens, USD, ZAR); breakdown by model; breakdown by task (id, title, tokens, USD, ZAR); top 5 most expensive tasks; comparison with the previous month. |
| `usage/LIFETIME.md` | Cumulative tokens, USD, and ZAR since project start, a table of one row per month, and total cost per completed task in both currencies. |

- The report is **idempotent**: re-running it for a month regenerates the same file from the log. The files are written onto the `usage` branch, beside the log.
- It runs automatically on the first day of each month (CI scheduled job) for the previous month, and can also be run by hand at any time for the current month to date.
- Months are cut on a fixed timezone (Africa/Johannesburg) so boundaries are unambiguous.
- Costs are shown in USD and ZAR. ZAR uses the rate stored on each log line, not a rate looked up when the report is generated.

### Tests

- **Unit:** cost calculation per model and token type, including ZAR from the stored monthly rate; a missing rate fails the write; month boundary handling (23:59 vs 00:00 in Africa/Johannesburg); unknown model fails loudly instead of costing zero.
- **Golden:** a fixed sample log produces exactly the expected monthly report and lifetime file.
- **Integrity:** the lifetime total equals the sum of all monthly totals, and the sum of the per-task rows equals the month total.
- **Idempotency:** running the report twice produces identical output.

## 9. Open questions

**Claims app**

- **Totals row:** `E30`, `G30` and `I30`-`N30` sum rows 11-20, while `D30`, `F30` and `H30` sum 11-29. Intentional? This only matters for claims with more than 10 items. Until confirmed, we leave it unchanged.
- **Ref (`A`):** optional, but should the app auto-fill it (e.g. the item number) or leave it blank, as in the example?
- **Attachment types and size limits:** confirm PDF/JPG/PNG and the per-file and per-claim maximums.
- **More than 19 items:** confirm that several xlsx files in one zip is acceptable to finance.
- **Line manager (`C32`):** keep the template default, or make it a profile setting?

**Usage tracking**

Decided in [sdlc.md](sdlc.md): a Cursor chat writes one self-reported row in `factory-tokenomics.md`. A `pnpm factory:local` run can also append `usage/usage-log.jsonl` on the orphan branch `usage` when the parent holds `result.usage`. The total is factory, release, and smoke runs.

- **Who receives the monthly report?** Committed on the `usage` branch, or also sent somewhere?
