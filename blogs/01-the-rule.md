# The rule

Something about the software factory worries me, and it isn't the code. It's me.

Since an agent started writing the code, my understanding of it has dropped. The pull request arrives, the tests pass, and I can merge it without ever having held the change in my head. The factory is fast, and that speed makes it easy to stop thinking.

So this series is an experiment: a software factory that asks. Instead of only producing code, it makes me earn the merge. The human in the loop has to think, not just click a button.

To test the idea I'm building a small expense claim app with the factory. The process is the point; the app is the excuse.

## The app

I fill in a form, attach a slip to each line, and export a filled copy of the finance template. I look at that workbook before anything is packaged. After I approve that exact file, Generate Claim builds a zip: the workbook, plus the original attachments, untouched. I email the zip. There is no database. The profile and the draft live in the browser. It is a simple solution that automates part of the employee expense claims process.

## The factory

The factory is the way the code gets written. A story is a GitHub issue on the Claims App board. When it is clear enough, an agent branches from `develop`, adds the tests the issue named, and opens one pull request. I add the label `ready for release` and I merge. A release fast-forwards `main` and tags that commit. Smoke runs on the tag.

## The rule

The factory may write the code. A story is not ready for the label until I can explain the change without the agent in the room.

Explaining it means naming three things:

- **The invariant:** the thing that must always stay true.
- **The test that would fail if the invariant slipped.** A passing test proves little if the same agent wrote both the code and the test, so I want to know which test would catch a break.
- **The file I actually opened.** Not the summary of the change. The file.

### Who asks

The factory asks before it writes anything. When I put a story on the board, the factory skill has the agent review the issue first. If something is missing, such as the invariant, the behaviour at an edge, or the test that should exist, the agent lists exactly what it needs. I answer by commenting on the issue.

No pull request exists at this point. The agent only opens one once the issue is refined enough to build from. A vague ticket doesn't produce vague code. It produces questions.

This puts the thinking where it's cheapest, before there's a diff to skim and nod through. By the time a pull request arrives, I've already had to say what the change is meant to do. The check at merge is then a second pass: can I still explain it, now that the agent has built it?

### Keeping myself honest

"I can explain it" is graded by the person who wants to merge, so I'm adding checks that are harder to fudge:

- I write my explanation before I read the pull request description.
- For the invariant, I predict which test would fail, then break the invariant and see whether it does.
- I record every time I merged without meeting the rule, and why. Time pressure will test this, and I'd rather have the honest record.
- Every so often I walk the whole app, not just the latest change. Understanding each merge doesn't guarantee I still understand the system.

## What the app is committed to

The output is a zip. The filled `Expense_Claim_Template.xlsx` sits beside an `attachments/` folder. The attachment bytes are the bytes that were uploaded. The template is used as it stands. The API is stateless. It receives the claim and returns the file. It stores nothing.

The total is strict: `Total = Cost + VAT`, to the cent, and a mismatch blocks export. The first sample spreadsheet prints a total of 169.4, but cost plus VAT on that sample is 194.4. The test fixture uses 194.4. I want that disagreement in the open, because it is the first place the spreadsheet and the rule meet, and the rule wins.

## Tracking costs

The factory logs the tokens it uses for implementation, release, and smoke runs on an issue. The count comes from the runner's usage object.

The published total is a lower bound. Chats outside a factory, release, or smoke run stay out of the count. Those chats are where I argue with a diff and decide an issue is still too thin. Issues 1 and 3 merged before the usage log existed, so their cost is blank rather than zero. Zero would be a guess; blank is the record.

I'll also track what the rule costs me: time spent explaining against time the factory saves.

## What's next

The next posts walk the specification, the code the factory shipped, the associated costs, and what I learn from using a factory that asks.

I'd like your input as I experiment:

- Where does your team draw the line between trusting the agent and verifying it?
- What would you want a factory to ask you before a merge?