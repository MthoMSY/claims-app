# The rule

The app is a small expense claim. I fill in a form, attach a slip to each line, and export a filled copy of the finance template. I look at that workbook before anything is packaged. After I approve that exact file, Generate Claim builds a zip: the workbook, plus the original attachments, untouched. I email the zip. There is no database. The profile and the draft live in the browser.

The factory is the way the code gets written. A story is a GitHub issue on the Claims App board. When it is clear enough, an agent branches from `develop`, adds the tests the issue named, and opens one pull request. I add the label `ready for release` and I merge. A release fast-forwards `main` and tags that commit. Smoke runs on the tag.

That split is the point of this series. The factory may write the code. A story is not ready for the label until I can explain the change without the agent in the room. Explaining it means naming the invariant, the test that would fail if the invariant slipped, and the file I actually opened.

## What the app is committed to

The decisions already written down are small and firm. They live in the README, sections 1 and 2.

The output is a zip. The filled `Expense_Claim_Template.xlsx` sits beside an `attachments/` folder. The attachment bytes are the bytes that were uploaded. The template is used as it stands: row 9, the finance codes, and the totals-row formulas wait for finance. The API is stateless. It receives the claim and returns the file. It stores nothing. A profile sits in localStorage. Drafts, including files, sit in IndexedDB. TypeScript runs end to end, with one shared Zod schema. The total is strict: `Total = Cost + VAT`, to the cent. A mismatch blocks export. The Ref column and the category columns are optional.

The first golden example is `Mtho_01.xlsx`. Its printed total is 169.4. Cost plus VAT on that sample is 194.4. The fixture that the tests will use is 194.4. I want that disagreement in the open, because it is the first place the spreadsheet and the rule meet, and the rule wins.

## What gets counted

The claims app calls no model at runtime. Tokens are the factory, release, and smoke runs for an issue. The count comes from the runner's usage object. A missing object means there is nothing to log. The log, the price table, the rand rate, and the reports live on an orphan branch named `usage`, which is never merged. `cost_usd` is priced when the line is written. `cost_zar` is that amount times the month's USD to ZAR rate, with months cut on Africa/Johannesburg. A missing rate stops the step before a pull request, a merge, or a tag.

The published total is a lower bound. Chats that are not part of a factory, release, or smoke run stay out of it. Those chats are where I learn the cell map, argue with a diff, and decide an issue is still too thin. The series will keep that second line by hand. It will not invent a token count to fill the gap.

Issues 1 and 3 already merged. The usage log was not there. Their boxes below, and in the later posts, say so. Zero would be a guess. Blank is the record.

The next posts walk the specification, the first code the factory shipped, and the preview gate I want understood before a form exists. The plan for the whole series is in [plan.md](plan.md).

## Cost

| | |
|---|---|
| Issue | This post is the rule for the series, written before a usage log exists |
| Factory tokens | not recorded |
| This story | not recorded |
| Lifetime so far | not recorded |
| Understanding | A story gets the label when I can explain the change without the agent, and the published total counts only factory runs that carried a usage object |
| Not recorded | Issues 1 and 3, and every untagged chat. No estimate |
