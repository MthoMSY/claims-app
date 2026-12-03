# Factory tokenomics

One row per factory issue. The Implement step writes the row on the issue branch before the pull request opens. A Cursor chat is not a local SDK agent, so `pnpm factory:usage` does not see it. This file is the usage record for those runs.

| Issue | Tokens burned | T-shirt | Date       | Notes                                      |
| ----- | ------------- | ------- | ---------- | ------------------------------------------ |
| #30   | ~400k         | TBD     | 2026-12-03 | PR #33; estimate (self-report); sizing pending |
| #35   | ~150k         | TBD     | 2026-12-03 | PR #42; estimate (self-report); sizing pending |
| #36   | ~220k         | TBD     | 2026-12-03 | PR #43; estimate (self-report); sizing pending |
| #37   | ~400k         | TBD     | 2026-12-03 | PR #44; estimate (self-report); sizing pending |
| #38   | ~450k         | TBD     | 2026-12-03 | PR #45; estimate (self-report); sizing pending |
| #39   | ~280k         | TBD     | 2026-12-03 | PR #46; estimate (self-report); sizing pending |
| #40   | ~200k         | TBD     | 2026-12-03 | PR #47; estimate (self-report); sizing pending |
| #41   | ~350k         | TBD     | 2026-12-03 | PR #48; estimate (self-report); sizing pending |
| #32   | ~120k         | TBD     | 2026-12-03 | PR #50; estimate (self-report); sizing pending |
| #49   | ~90k          | TBD     | 2026-12-03 | PR #51; estimate (self-report); sizing pending |

- **Tokens burned** — agent self-report estimate for that issue's factory work. Not Cursor Admin API billing. The file does not store USD or ZAR.
- **T-shirt** — `XS` / `S` / `M` / `L` / `XL`, chosen by **Gemini 4 Carbon** (`gemini-4-carbon-medium`) using agile sizing (complexity, uncertainty, effort). Do not size from the token estimate alone. If that model is unavailable, use `TBD` and note `sizing pending`.
