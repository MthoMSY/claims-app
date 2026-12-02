# Web client decisions

This file records choices made while scaffolding `apps/web`. It does not decide open questions in `initial-plan.md` section 9.

## Scope

Issue #3 is a React and Vite client shell. There is no claim form, so the page is a heading only. React Hook Form, Zod, Zustand, and `idb-keyval` stay out until a later issue adds the form and drafts.

The directory is `apps/web`, as in `initial-plan.md` section 4.

## Toolchain

- Node is pinned to `26.14.0` in the repo `.nvmrc`. That is the latest stable release (Lithium, 2026-11-30). Node 27 is still an alpha, so it is not the pin.
- The package manager is pnpm `12.25.1`, the latest release at the time of the scaffold. The repo is a pnpm workspace so later `apps/api` and `packages/*` can join it.
- TypeScript is `7.0.2`. `strict` is on in both `tsconfig.app.json` and `tsconfig.node.json`, along with `noUnusedLocals`, `noUnusedParameters`, and `noFallthroughCasesInSwitch`.
- Vite is 8 and React is 19, matching the current Vite React TypeScript starter. The starter's demo page is not used.
- Lint is Oxlint, the linter that starter ships with.

## Tests

Section 6 item 1 names Vitest. For this shell the unit tests are component tests of `App`: the heading renders, and there is no form.

Items 2 to 7 need the workbook generator. Item 8 needs the form. Those tests are not part of this issue. `test:e2e` is not a script yet, so `pnpm check` skips it.

## Theme shell

Issue #21 is the visual shell only. There is still no claim form, validation, items, storage, or export.

- Tailwind CSS 4, through `@tailwindcss/vite`. Layout and tokens live in Tailwind, not a PostCSS Tailwind 3 setup.
- shadcn-style primitives are copied into `src/components/ui`: button, input, label, textarea, select, and dialog. Radix supplies dialog, label, and select, and the button uses Radix Slot. `class-variance-authority`, `clsx`, and `tailwind-merge` build the class names. `App` does not import these primitives.
- Lexend, weights 300, 400, and 500, is loaded from Google Fonts. The fallback is `system-ui, sans-serif`. Body text is 16px at weight 300.
- Palette: charcoal `#2C3234`, title band `#1795D4`, heading `#22567C`, body text `#545454`, page `#FFFFFF`, items band `#F4F6F7`. Light theme only. No image, icon asset, or Equal Experts logo.
- React Hook Form, Zod, Zustand, and `idb-keyval` stay out of this issue.
