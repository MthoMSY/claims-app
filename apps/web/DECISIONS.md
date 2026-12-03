# Web client decisions

This file records choices made while scaffolding `apps/web`. It does not decide open questions in `initial-plan.md` section 9.

## Scope

Issue #3 is a React and Vite client shell. There is no claim form, so the page is a heading only. React Hook Form, Zod, Zustand, and `idb-keyval` were left out of that shell. Issue #22 uses React Hook Form and Zod for Claim details. Issue #36 adds Zustand and `idb-keyval` for profile and drafts.

The directory is `apps/web`, as in `initial-plan.md` section 4.

## Toolchain

- Node is pinned to `26.14.0` in the repo `.nvmrc`. That is the latest stable release (Lithium, 2026-11-30). Node 27 is still an alpha, so it is not the pin.
- The package manager is pnpm `12.25.1`, the latest release at the time of the scaffold. The repo is a pnpm workspace so later `apps/api` and `packages/*` can join it.
- TypeScript is `7.0.2`. `strict` is on in both `tsconfig.app.json` and `tsconfig.node.json`, along with `noUnusedLocals`, `noUnusedParameters`, and `noFallthroughCasesInSwitch`.
- Vite is 8 and React is 19, matching the current Vite React TypeScript starter. The starter's demo page is not used.
- Lint is Oxlint, the linter that starter ships with.

## Tests

Section 6 item 1 names Vitest. Issue #3 tested the heading and the absence of a form. Issue #22 adds the header part of that schema validation, and the form portion of item 8: the Claim details fields, the date default, and inline errors. Playwright, the download, and draft reload are not part of issue #22.

Items 2 to 7 need the workbook generator. Issue #41 adds `pnpm test:e2e` (Playwright) so `pnpm check` runs it.

## Theme shell

Issue #21 is the visual shell only. That issue did not add a claim form, validation, items, storage, or export.

- Tailwind CSS 4, through `@tailwindcss/vite`. Layout and tokens live in Tailwind, not a PostCSS Tailwind 3 setup.
- shadcn-style primitives are copied into `src/components/ui`: button, input, label, textarea, select, and dialog. Radix supplies dialog, label, and select, and the button uses Radix Slot. `class-variance-authority`, `clsx`, and `tailwind-merge` build the class names. `App` does not import these primitives.
- Lexend, weights 300, 400, and 500, is loaded from Google Fonts. The fallback is `system-ui, sans-serif`. Body text is 16px at weight 300.
- Palette: charcoal `#2C3234`, title band `#1795D4`, heading `#22567C`, body text `#545454`, page `#FFFFFF`, items band `#F4F6F7`. Light theme only. No image, icon asset, or Equal Experts logo.
- React Hook Form, Zod, Zustand, and `idb-keyval` stayed out of this issue.

## Shared schema package

Issue #35 moves the claim Zod schemas, money helpers, categories, attachment name checks, and the Excel cell map into `packages/schema` (`@claims-app/schema`). `apps/web` imports that package. Cell addresses live only in the package cell-map config.

## Claim details

Issue #22 adds the Claim details section on the claims page. React Hook Form and Zod validate this section. The header schema now lives in `@claims-app/schema`.

- Line manager is a required field the user types. The template default "Steve Riley" is not prefilled.
- Reference is optional. An empty reference is valid.
- Dates are `YYYY-MM-DD`. The date input defaults from a `today` prop, which defaults to the browser's local calendar date. Tests pass a fixed `today`.
- Issue #22 kept values in session state only. Issue #36 persists the profile and drafts.
- This issue does not add claim items, a dialog, or an export control.

## Profile and drafts

Issue #36 persists the claim profile and drafts in the browser. There is still no database and no server-side claim storage.

- Profile fields are name, position, project, and line manager. Zustand `persist` writes them to localStorage under `claims-profile`. On load they prefill Claim details. An empty profile stays empty; "Steve Riley" is not prefilled.
- Drafts are the in-progress claim date, reference, item rows, and attachment file bytes. They live in IndexedDB via `idb-keyval` under `claims-draft`. Attachment bytes are stored and restored unchanged.
- Claim date defaults to today when there is no draft date. Reference is part of the draft, not the profile.
- This issue does not add Export, Approve, or Generate Claim.

## Claim items

Issue #23 adds the items section on the pale gray band and the Add item dialog. The list starts empty. React Hook Form and the item schema in `@claims-app/schema` validate the dialog.

- Cost, VAT, and total are stored as integer cents. The form derives the total before the schema checks `Total = Cost + VAT`.
- The browser accepts one non-empty `pdf`, `jpg`, `jpeg`, or `png` by extension. It does not read the file bytes and does not set a size limit.
- Ref starts empty. Category is optional; a chosen category stores the item total. Chargeable is empty, Y, or N. Costing month is free text. Comments default to the current claim project when the dialog opens.
- Each saved item has a client-generated id that is not shown. The list is not capped at 19. There is no export control.

## Item actions

Issue #24 adds Edit, Duplicate, and Remove on each saved item. The attachment file stays in memory with the row. Its bytes are not read or rewritten.

- Edit opens the same dialog, titled Edit item, filled from that row, including the attachment file name. Saving a valid edit replaces the row and keeps its id. Cancel leaves the row as it was. A replacement file uses the same rule as add: `pdf`, `jpg`, `jpeg`, or `png`, and the file must be non-empty.
- Duplicate appends a new row with the same field values, a new id, and a copy of the attachment file. It does not ask for a new file.
- Remove deletes that row immediately. There is no confirm dialog. Removing the last row shows "No items yet." again.
- This issue does not add a claim status line or an export control.

## Claim status

Issue #25 shows a Claim status region under the items section. `claimStatus` reads the current claim values. It does not read which fields have been blurred, and it does not store the claim or call the API.

- Empty required header fields are name, position, project, date, and line manager. Reference does not count. An empty item list is reported on its own. An item with no attachment is named by its description, or by its position in the list when the description is blank.
- The claim is complete when those header fields are filled, there is at least one item, and every item has an attachment. The line includes the item count.
- There is no Export, Approve, or Generate Claim control. Completeness is the status line only.

## API export and package

Issue #38 adds the export and package boundary on `apps/api`. The server stores no claim state between requests.

- `POST /export` accepts multipart `claim` JSON (schema package shape), fills the template, and returns one `.xlsx`, or a zip of workbooks when the claim needs more than one sheet.
- `POST /package` accepts the locked claim snapshot, approved workbook byte(s), and attachment files. It verifies workbook cells against the snapshot, then zips those approved bytes with `attachments/`. It does not fill the template again.
- Magic bytes (PDF, JPG, PNG), 10 MiB per file, and 25 MiB per claim are enforced on the API. The browser still checks extension and non-empty only.

## Export Excel and in-app preview

Issue #39 adds Export Excel and the read-only preview on the claims page. Approve and Generate Claim stay out of that issue; issue #40 adds them.

- Export Excel is enabled only when the Claim status line is complete and `claimPackageSchema` passes, including the strict total. The client posts the claim JSON to `POST /export` (Vite proxies `/export` to the API in dev).
- A successful export keeps the returned bytes, parses header, item rows, and totals from those bytes with the shared cell map, and offers a download of the same bytes. The in-app grid is a view of the file, not a second calculation.
- More than 19 items returns a zip of workbooks. The preview shows every workbook as a stacked section titled with that workbook's file name. There are no tabs.
- Any edit to profile, items, or attachments clears the stored export and the preview. A failed export leaves the form visible and shows no preview.

## Playwright e2e

Issue #41 adds `pnpm test:e2e` (Playwright in `apps/web/e2e`). The suite starts the real API and Vite via Playwright `webServer`, uses fixture attachments, and does not mock `generateClaimPackage`. The `@smoke` test is the zip happy path through Generate Claim. Vitest excludes `e2e/`.

## Approve and Generate Claim

Issue #40 adds Approve and Generate Claim after a successful export, following `claim_add_flow.md`.

- Approve is available only after a successful export. It locks the current export only: the claim snapshot and those exact workbook bytes. There is no server-side session; the client holds the locked bytes until Generate Claim or an edit.
- Generate Claim is hidden, not merely disabled, until that export is approved. It posts the locked snapshot, locked workbook byte(s), and attachment files to `POST /package` (Vite proxies `/package`). The API zips those locked bytes; the browser does not fill the template again.
- A single exported `.xlsx` is sent as `workbook`. A multi-workbook export zip is unpacked on the client and sent as `workbook_1`, `workbook_2`, …. The zip name and `attachments/` naming match README section 5 and the generator package.
- Any edit to profile, items, or attachments clears the export, the preview, and the approval, and hides Generate Claim. A new export after Approve also clears the previous approval.
