# A factory that asks

The factory is a process with a board, three credentials, and a habit of stopping. It is written down in `sdlc.md`. Issue 1 put that document in the repo, along with the claim-add flow and the first copy of the plan. The plan has since moved into the README. The rules have not loosened.

## When work starts

Stories sit on the GitHub project Claims App. The status field is the column.

A story that is not Ready is not started. The factory comments that work cannot start, and it leaves the status alone. A Ready story that is missing the change, the acceptance criteria, or the tests gets a Question and stays Ready. The first line of every factory comment is `Factory`. The second is the step: `Question`, `Implement`, `Release`, `Smoke`, or `Cost`.

Starting work sets the status to In progress before the branch exists. If that update fails, there is no branch. The branch name is `issue-<n>/<type>/<description>`, from `develop`. A red check or a `REQUEST_CHANGES` review comes back to that same branch, and the status returns to In progress.

The pull request targets `develop`. The body maps each acceptance criterion to a test. The link is `Refs #n`. A closing keyword would let the pull request shut the issue. Smoke closes the issue, and only when smoke passes.

When `pnpm check` has passed and CI is green on the head SHA, the status becomes In review. I add `ready for release` to the pull request and I merge it. The factory never adds that label and never merges. GitHub will not let the author approve their own pull request, so the label is the human mark. A comment is not a substitute for it.

## Three credentials

Implement may push the issue branch, open the pull request, comment, and move status between In progress and In review. It cannot edit the issue title or body, approve, merge, push `develop` or `main`, tag, or add the label. It runs with no secrets. It executes the code it just wrote, on the issue branch, before I have reviewed it.

Release may fast-forward `main` to the merged commit and create the annotated tag. It is a different credential. It refuses when the status is wrong, the label is missing, `main` is not an ancestor of `develop`, or `develop` is ahead by more than that one pull request. One release holds `refs/locks/release`.

Smoke checks out the tag and runs `pnpm test:e2e --grep @smoke`. A pass closes the issue and drops the lock. A failure leaves the lock, leaves the issue open, and opens a follow-up that waits until I set it to Ready. While the smoke tests do not exist, the comment says skipped, lists the checks, and holds nothing.

`pnpm check` is the same command locally and in CI: lint, build, unit, then end-to-end. A script that is not in the repo yet is skipped and named. A script that exists has to pass. The tests the issue named have to be part of the change.

## What issue 3 shipped

Issue 3 was the first story with application code. The pull request merged as #5. The commit message is the scope: a strict React and Vite shell so the client can be built and tested.

The page is a heading.

```tsx
export function App() {
  return (
    <main>
      <h1>Claims</h1>
    </main>
  )
}
```

The test renders that heading and asserts that the page has no form. That is the whole product surface. Section 6 of the plan names eight kinds of test. This issue could only reach the first, and only as a component test. The golden workbook, the logo, the zip, and Playwright need a generator and a form. `apps/web/DECISIONS.md` says those stay out, and that `test:e2e` is absent, so `pnpm check` skips it.

The same file records the pins, because a scaffold is where an agent will otherwise pick a stack and move on. Node is `26.14.0`. pnpm is `12.25.1`. TypeScript is `7.0.2`, with `strict`, `noUnusedLocals`, `noUnusedParameters`, and `noFallthroughCasesInSwitch`. Vite is 8 and React is 19. Lint is Oxlint, which the starter ships. The directory is `apps/web`, as the plan already said. React Hook Form, Zod, Zustand, and `idb-keyval` wait for the issue that adds the form and the drafts.

I can explain this diff in a few sentences. The client builds. The heading is the contract. The form libraries are a later story. The decisions file is the understanding I kept: what was chosen, and what was refused until the issue for it exists.

The cost of that run was not recorded. The usage branch was still a section of the plan. The next post writes down the preview gate, so the form issue has a sequence I already understand.

## Cost

| | |
|---|---|
| Issue | #3, Scaffold the frontend |
| Factory tokens | not recorded |
| This story | not recorded |
| Lifetime so far | not recorded |
| Understanding | Issue 3 shipped a heading and a test that the page has no form, and the form libraries wait for a later issue |
| Not recorded | The usage log did not exist when issue 3 merged. No estimate |
