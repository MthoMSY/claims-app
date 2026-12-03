---
name: issue-branch-workflow
description: >-
  Git workflow for claims-app: branch from latest develop as
  issue-<n>/<type>/<description>, commit on that same branch, and run pnpm
  check before opening a pull request into develop. Use when implementing an
  issue, committing, pushing, or opening a pull request.
---

# Issue branch workflow

Use this for every code change. The factory roles and comment format are in [the software factory skill](../software-factory/SKILL.md) and [sdlc.md](../../../sdlc.md).

## 1. Issue number

If the user has not given an issue number, ask before creating a branch or committing. Do not invent one.

## 2. Branch from latest `develop`

```bash
git fetch origin
git checkout develop
git pull origin develop
git checkout -b issue-<n>/<type>/<description>
```

- Example: `issue-12/feat/export-excel-preview`
- Type is one of `fix`, `feat`, `docs`, `test`, `chore`
- Description is lowercase words separated by hyphens. No `:`
- The first implement creates the branch. A red check or review feedback commits to that same branch. Do not open a second branch for the same issue
- If `develop` does not exist, stop and ask. Do not branch from `main`
- Do not create this branch unless Status on Claims App is `In progress`. The factory sets that only from `Ready`. A story that is not `Ready`, and not already `In progress`, is not started

## 3. Commit

Commit only when the user asked, or when a factory implement step is in progress and the check has been run. Do not commit on `develop`, `main`, or `usage`.

## 4. Before the pull request

`pnpm check` runs, in order, and stops at the first failure:

1. `pnpm lint`
2. `pnpm build`
3. `pnpm test`
4. `pnpm test:e2e`

A script that is not in the repo yet is skipped and named in the Implement comment. A script that exists must pass. Infer which tests to add or update from the acceptance criteria and the change; those tests must be part of that run. Do not require the issue to list exact test file paths.

Do not open the pull request while the check is red.

## 5. Pull request

Base is `develop`. Link the issue with `Refs #n`. Do not use `Fixes`, `Closes`, or `Resolves`.

Push only the issue branch:

```bash
git push -u origin HEAD
```

Do not push `develop` or `main`. Do not force-push either. Do not merge the pull request.

## Checklist

```text
- [ ] Issue number obtained
- [ ] Status was Ready, then set to In progress before the first branch
- [ ] Branched from latest develop as issue-<n>/<type>/<description>
- [ ] Later passes use that same branch
- [ ] Inferred tests added or updated, passing, and summarized on the PR
- [ ] pnpm check passed, or absent scripts listed
- [ ] Pull request targets develop and uses Refs #n
- [ ] Status set to In review only after pnpm check and CI are green
- [ ] Not merged
- [ ] ready for release was not added by the factory
```
