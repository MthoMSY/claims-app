# The spreadsheet is the specification

The product is a workbook finance already uses. The form is a way to fill `Expense_Claim_Template.xlsx` without retyping it into Excel. Understanding the app starts with the sheet. The application code can wait.

Section 3 of the README is the map. One config file will hold the addresses, `{ name: 'B3', ... }`, and the rest of the code will stay away from cell letters. That rule is there so a later diff can be checked against a single list.

## Header

The header is six cells.

| Cell | Field | Where it comes from |
|---|---|---|
| `B3` | Name | profile |
| `B4` | Position | profile |
| `B5` | Project | profile or the claim |
| `B6` | Date | today, unless set |
| `B7` | Reference | optional |
| `C32` | Line manager | profile. The template default is Steve Riley |

`C32` sits down by the signature block. It is still a header field. The rows between the items and that cell are part of what the factory is forbidden to redesign.

## Lines

A form holds 19 item rows, 11 through 29.

| Column | Field | Required |
|---|---|---|
| A | Ref | no |
| B | Date, `d mmmm yyyy` | yes |
| C | Description | yes |
| D | Cost, excluding VAT | yes |
| E | VAT | yes, and zero is allowed |
| F | Total, D plus E | calculated |
| G–N | Category amount | no |
| O | Chargeable, Y or N | no |
| P | Project | no |
| Q | Costing month, `mmmmyyyy` | no |
| R | Comments, defaulting to the project name | no |

The categories across G to N are Travel SA, Travel overseas, Subsistence, Accommodation, Business Entertainment, Stationery, Telephone, and Other. A category cell is written when one is chosen.

Past 19 items, the plan is several workbooks in the one zip, `_1`, `_2`, and so on, 19 rows each. Finance has not confirmed that shape. Until the issue says so, it stays a proposal.

## What stays put

Row 9 is finance codes. The formulas on row 30 stay. Rows 32 to 41 are the signature block. The logo drawing stays. Merged cells stay. Attachment bytes stay as uploaded. There is no database beyond the profile and the drafts. `Total = Cost + VAT` stays strict.

Those are the invariants in `sdlc.md`. The factory leaves a Question and does not branch when a story would change one of them, unless the issue text itself records the decision.

## The sample that fails its own total

`Mtho_01.xlsx` is the first golden example. Its Total is 169.4. Cost plus VAT on that sample is 194.4. The golden fixture uses 194.4.

I want the tests to lock the rule, and I want the original workbook left as evidence of why the rule exists. A generator that copied 169.4 into the total would match the sample and break the specification. The test that reads the workbook back has to expect 194.4, and it has to show that row 9 and the formulas were left alone.

## Left open on purpose

Section 9 of the README lists the questions I will not let a story close by accident.

The totals row is uneven. `E30`, `G30`, and `I30` to `N30` sum rows 11–20. `D30`, `F30`, and `H30` sum rows 11–29. That only shows once a claim has more than ten items. It stays as printed until someone confirms it.

Ref in column A is optional. The example leaves it blank. Auto-filling the item number would be a new decision.

PDF, JPG, and PNG are the proposed types. Per-file and per-claim size limits are still to be confirmed.

Several xlsx files in one zip, once a claim passes 19 items, needs a yes from finance.

The line manager in `C32` has a template default. Making it a profile setting is the behaviour the README already describes, and it is also still listed as open. A story that picks one has to say `Decision:`.

The usage question is smaller. The log lives on `usage`. Who else receives the monthly report is still open.

This is the specification I have to be able to recite before the generator exists. The next post is the first code that shipped against it: a page with a heading, and a test that there is no form yet.

## Cost

| | |
|---|---|
| Issue | The map is README section 3 and the open questions in section 9. No implementation story yet |
| Factory tokens | not recorded |
| This story | not recorded |
| Lifetime so far | not recorded |
| Understanding | Header cells, rows 11–29, the frozen rows, and a golden total of 194.4 against a sample that says 169.4 |
| Not recorded | No factory run covers writing this map down. No estimate |
