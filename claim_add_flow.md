# Claim add flow

A claim is edited in the app, exported as the real filled `.xlsx` for preview in Excel or Google Sheets, and only then approved. Generate Claim appears after that approval and packages the approved workbook with the attachments.

This does not start the app build. The zip decision in [initial-plan.md](initial-plan.md) section 2 stays: Generate Claim is `Expense_Claim_<Name>_<YYYY-MM>.zip` (filled workbook plus `attachments/`). What this flow adds is the gate in front of that zip.

The README line "output is just the filled out excel spreadsheet for now" is replaced by this sequence: `.xlsx` preview first, zip only after approval.

The file the user previews is `.xlsx`, the filled `Expense_Claim_Template.xlsx`. Excel and Google Sheets both open that file. There is no Google Sheets API and no second spreadsheet built only for display.

## Steps

1. **Open the app.** Profile (name, position, project, line manager) loads from localStorage and fills header cells `B3`–`B5` and `C32`. Claim date (`B6`) defaults to today. Reference (`B7`) stays optional.
2. **Enter items.** The list starts empty. There is no blank first row. Add, remove, and duplicate as needed. Each item has date, description, cost, VAT, a read-only total, the optional columns from the template map, and one required attachment (PDF, JPG, or PNG).
3. **Export Excel.** Enabled only when the shared Zod schema passes, including `Total = Cost + VAT` to the cent and an accepted attachment on every item. The stateless API fills the template and returns the `.xlsx` bytes. More than 19 items: one workbook per 19 rows (`_1`, `_2`, …), returned together for preview. Failure leaves the user on the form. No approval and no Generate Claim.
4. **Preview.** The returned bytes are the preview. The app shows a read-only view of those sheets (header, item rows, totals) parsed from the file, and a download of the same bytes. The user opens that download in Excel or Google Sheets. The in-app grid is a view of the file, not a separate calculation.
5. **Approve.** Available only after a successful export. Approving locks that export: the claim snapshot and those exact `.xlsx` bytes.
6. **Generate Claim.** Hidden until the current export is approved. It packages the locked `.xlsx` bytes unchanged, plus `attachments/` named `NN_YYYY-MM-DD_<slug>.<ext>`. The user downloads the zip and emails it.

```mermaid
stateDiagram-v2
  [*] --> Editing
  Editing --> Exporting: Export Excel
  Exporting --> Editing: export failed
  Exporting --> Preview: xlsx ready
  Preview --> Approved: Approve
  Preview --> Editing: any edit
  Approved --> Editing: any edit
  Approved --> Packaged: Generate Claim
```

## Rules

- Any edit to profile, items, or attachments clears the export, the preview, and the approval, and hides Generate Claim. The user exports again.
- Generate Claim zips the approved workbook bytes. It does not fill the template a second time.
- The server still checks the uploaded workbook against the locked snapshot (header and item cells) before zipping. A stale or swapped file is rejected.
- Row 9, row 30 formulas, the signature block, the logo, and merged cells stay untouched, as in [initial-plan.md](initial-plan.md) section 3.
