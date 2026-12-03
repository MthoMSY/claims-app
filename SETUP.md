# Setup

## Node and pnpm

The Node version is in `.nvmrc`.

```sh
nvm use
```

This repo uses pnpm. The version is the `packageManager` field in `package.json`.

## Install

From the repo root:

```sh
pnpm install
```

## Run

The web app and the API are separate processes. Start both from the repo root.

Web (`apps/web`):

```sh
pnpm --filter web dev
```

Vite serves the app and prints the local URL. The config does not set a port, so Vite uses its default, http://localhost:5173.

API (`apps/api`):

```sh
pnpm --filter api dev
```

The API listens on port 3000, or on `PORT` when that variable is set.

To run the compiled API, build it and then start it:

```sh
pnpm --filter api build
pnpm --filter api start
```

To preview the built web app:

```sh
pnpm --filter web build
pnpm --filter web preview
```

## Scripts

`pnpm install` is the install step. It is not a `package.json` script.

Commands below that name a workspace are run from that directory, or from the repo root with `pnpm --filter <name> <script>`.

### Repo root

| Script | Command |
| --- | --- |
| lint | `pnpm lint` |
| build | `pnpm build` |
| test | `pnpm test` |
| test:e2e | `pnpm test:e2e` |
| check | `pnpm check` |

`lint`, `build`, and `test` run that script in each workspace package that has it. `pnpm test:e2e` runs the Playwright suite in `apps/web` (it starts the API and Vite via Playwright `webServer`; build the API first, or run after `pnpm build`). `pnpm check` runs lint, build, test, and then `test:e2e`.

### `apps/web`

| Script | Command |
| --- | --- |
| dev | `pnpm dev` |
| build | `pnpm build` |
| lint | `pnpm lint` |
| test | `pnpm test` |
| test:e2e | `pnpm test:e2e` |
| preview | `pnpm preview` |

`dev` starts the Vite dev server. `preview` serves the production build. `test:e2e` is the Playwright suite; install Chromium once with `pnpm exec playwright install chromium` from `apps/web`.

### `apps/api`

| Script | Command |
| --- | --- |
| dev | `pnpm dev` |
| build | `pnpm build` |
| start | `pnpm start` |
| lint | `pnpm lint` |
| test | `pnpm test` |

`dev` runs the TypeScript entry with Node. `start` runs the compiled `dist/index.js`, so run `build` before `start`.
