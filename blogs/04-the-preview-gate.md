# The preview gate

The zip is the package I email. It is not the first file the app produces. `claim_add_flow.md` puts a gate in front of it: I export the real filled workbook, I look at it, I approve that export, and only then does Generate Claim appear.

The flow was written with the factory, in issue 1, before the client had a form. The form issue will be measured against this sequence. I want the sequence readable now, while the page is still a heading.

`claim_add_flow.md` points at `initial-plan.md` for the zip decision and the frozen rows. Issue 4 moved that plan into the README and removed the separate file. The decisions themselves are unchanged. The zip is still `Expense_Claim_<Name>_<YYYY-MM>.zip`. Row 9, the row 30 formulas, the signature block, the logo, and the merged cells stay put.

## The sequence

1. The app opens. The profile loads from localStorage and fills `B3`, `B4`, `B5`, and `C32`. The claim date in `B6` defaults to today. The reference in `B7` stays optional.
2. I enter items. The form starts with one empty item. I can add, remove, and duplicate. Each item has a date, a description, a cost, VAT, a read-only total, the optional columns from the template map, and one attachment. The attachment is required. The proposed types are PDF, JPG, and PNG.
3. Export Excel is enabled when the shared Zod schema passes. That includes `Total = Cost + VAT` to the cent, and an accepted attachment on every item. The API fills the template and returns the `.xlsx` bytes. More than 19 items means one workbook per 19 rows, named `_1`, `_2`, and so on, returned together for preview. A failed export leaves me on the form. There is no approval and no Generate Claim.
4. The preview is those bytes. The app shows a read-only view of the header, the item rows, and the totals, parsed from the file, and a download of the same bytes. I open the download in Excel or Google Sheets. The grid in the app is a view of the file. There is no second spreadsheet and no Google Sheets API.
5. Approve is available after a successful export. Approving locks the claim snapshot and those exact workbook bytes.
6. Generate Claim stays hidden until the current export is approved. It packages the locked bytes unchanged, with `attachments/` named `NN_YYYY-MM-DD_<slug>.<ext>`.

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

## The rules I have to be able to point at

Any edit to the profile, the items, or the attachments clears the export, the preview, and the approval, and hides Generate Claim. I export again.

Generate Claim zips the approved workbook. Filling the template happens at export. The zip step packages the file I approved.

The server checks the uploaded workbook against the locked snapshot, header cells and item cells, before it zips. A stale file or a swapped file is rejected.

Those three rules are the ones a later diff can violate while the tests still look green, if the tests only check that some zip downloaded. The tests for this gate have to show that the bytes in the zip are the bytes from the approved export, and that an edit between export and approval sends me back through export.

The cell map in the README is still the list of what "header and item cells" means. `B3` through `B7`, `C32`, and columns A through R on rows 11–29. When the form issue lands, I want a function per header cell that I can name, and a test that an edit clears the approval.

Nothing in the client does this yet. `App` renders the heading `Claims`, and the unit test asserts that there is no form. This post is the specification for the gate, written while that is still true. The cost of writing it down was not a factory run with a usage object.

## Cost

| | |
|---|---|
| Issue | The gate is `claim_add_flow.md`, from issue 1. The form that follows it has no issue yet |
| Factory tokens | not recorded |
| This story | not recorded |
| Lifetime so far | not recorded |
| Understanding | Generate Claim packages the approved workbook bytes, and an edit clears that approval |
| Not recorded | Issue 1 merged before the usage log. No estimate |
