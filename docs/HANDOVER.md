# Handover, 22 December 2026

One page for a person or an AI picking this project up. It points at the evidence and does not replace it. If this page and the repository disagree, trust the repository and fix this page.

- **To play:** [HOW_TO_PLAY.md](HOW_TO_PLAY.md).
- **What is finished, what is left and in what order:** [COMPLETION_REVIEW_2026-12-22.md](COMPLETION_REVIEW_2026-12-22.md).
- **What the owner has decided:** [items 1 to 207](decisions/OWNER_DECISIONS_2026-12-07.md), and the earlier records beside it in `decisions/`.
- **The old version of this page** (November history): [HANDOVER_ARCHIVE_2026-12-05.md](HANDOVER_ARCHIVE_2026-12-05.md).

## What this is

A browser-based statistical cricket management game: a TypeScript monorepo with a Vite and React web app, deterministic match engines, IndexedDB saves and portable `.lcxxvi` files. On Windows it also runs in its own WebView2 window. Everything is fictional by default. One optional name layer shows altered names of real Australian domestic clubs and players. It is an alpha. Repository (public): https://github.com/SamForbes70/lord-cricket-xxvi, default branch `main`.

## Where it stands on `main` (`10896e9`)

- **Eight-team career:** many seasons, ageing, youth, contracts, statistics, awards and stories.
- **Three-tier career** (plan steps 5 to 8): 24 clubs in three tiers with promotion and relegation, simulated internationals, club cash, scouted ratings, a live auction, your own renewals, morale, traits and press conferences. New careers start on world state V18.
- **Exhibitions, scenarios, tournaments, tours, auctions,** rain and player reviews.
- **Player Editor** for exhibitions (stage E2a), **pitch reports** (9A), **back up and restore of all saves** (11A), and **the game's own Windows window** (11B and 11C).
- **Match models:** new T20 exhibitions with the world's clubs use `calibrated-t20-04`; other new T20 play uses `calibrated-t20-03`; new one-day play uses `calibrated-odi-01`; five-day matches use `synthetic-alpha-01`. The `-04` and one-day holdout checks failed and are published as failures. A saved match, career or tournament keeps its model.

**Not on `main` yet:** the Player Editor in careers (E2b, branch `editor/e2b-careers`, world state V19), the full stage 8C soak (branch `step8/press-soak`), and a fix for a run-out that can stop a match with player reviews for good (draft #350).

**Next after those:** stage 9B, wash-outs, is built on branch `step9/washouts` (world state V20, export V21; [build note](pavilion/step9/STAGE9B_WASHOUTS.md), [plan](pavilion/step9/STAGE9B_WASHOUT_PLAN.md)). It merges after E2b, and only once its full soak has finished and been checked (item 206, Q12). Only one stage that adds a world state version may be in the merge queue at a time.

**Biggest risk:** no human playtest, owner-PC measurement or screen-reader walkthrough is recorded. Stage 16 was passed by the owner's direction with none of its parts run ([record](verification-stage16/OWNER_DIRECTION_2026-11-18.md)); never call those measured. Stage 11D, the owner's check of the Windows window, is NOT RUN.

## Run it

Node.js 22.12 or later (Python 3 only for `verify:09:core`).

```bash
npm ci
npm run build
node start.mjs        # then open http://127.0.0.1:4180/
```

On Windows, double-click `Play-Lord-Cricket.bat`. `npm run package:game` writes shareable zips to `release-packages/`. The `windows-game` zip, with the game's own window, comes from the full suite's Windows core leg.

## Verify it

```bash
npx tsc -b                      # always first after a pull: compiled packages go stale
npm run lint
npm run schemas:check
npm run budgets:check           # after npm run build
npx vitest run <files>          # targeted unit tests
npm run verify:09:core          # schemas, build, typecheck, lint, vectors, unit tests
npx playwright test --config playwright.ui.config.ts <spec>
```

- Pull requests run `pr-gate` (7 checks, Linux and Chromium). The full suite, `verify.yml` (Linux and Windows, Chromium and Firefox), runs on every push to `main`, nightly and on demand.
- A change to the game, interface, engine, a model, saved data or packaging also needs a green full suite on its branch: `gh workflow run verify.yml --ref <branch>`. Docs, tooling, CI and research may merge on `pr-gate` alone.
- Details: [VERIFICATION_GUIDE.md](VERIFICATION_GUIDE.md).

## Rules that catch people out

- Never widen a saved format: add a version, and take a new format to the owner first. Older careers move only by a one-way upgrade the player chooses at a season opening.
- Older builds cannot read saves made by newer ones.
- Do not change the frozen engines, generator, random stream or probability tables. Never read the holdout data.
- Bundle budgets are raised only with the owner's approval, in a commit touching only [BUNDLE_BUDGETS.json](BUNDLE_BUDGETS.json), at the size measured on the branch merged with `main` (item 201).
- A three-tier import must stay within 768 MiB (item 44).
- Other clubs' true ratings must never reach the page in a three-tier career (items 59, 65 and 85).
- Schema counts are pinned in `tests/unit/contracts.test.ts` and `tests/unit/scoring-fixtures.test.ts`, and change with every new schema.
- `npm run typecheck` checks test files; `npx tsc -b` does not. Windows CI fails on any skipped browser test. Vitest has a fixed 60 s limit on one synchronous stretch.
- Do not mark an owner gate passed or change repository settings.

## Read in this order

1. [AGENTS.md](../AGENTS.md) and [AI_CONTINUATION.md](AI_CONTINUATION.md): the rules.
2. [COMPLETION_REVIEW_2026-12-22.md](COMPLETION_REVIEW_2026-12-22.md): status and queue.
3. The owner decisions for the stage you are working on, then its note under `docs/pavilion/`.
4. [ENGINEERING_GUIDE.md](ENGINEERING_GUIDE.md) and [../packages/persistence/README.md](../packages/persistence/README.md).

[CURRENT_STATUS.md](CURRENT_STATUS.md) and [CAPABILITY_MATRIX.md](CAPABILITY_MATRIX.md) hold more detail, much of it dated history.
