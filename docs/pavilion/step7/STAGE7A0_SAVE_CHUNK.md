# Stage 7A.0: load the three-tier career's save code on demand

Owner decision 62 of 7 December 2026 ([record](../../decisions/OWNER_DECISIONS_2026-12-07.md), item 62): "Make room by
loading save code on demand. Export and import move into a separate piece of code the worker loads only when the player
exports or imports. The worker budget is not raised."

Branch `step7/save-chunk`, from `main` at `678189e`. Code revision tested: `5bbea4f` (the commit after it adds only this
report). Machine: Linux container, 4 CPUs, 17 GB, Node 22.23.5, Playwright 1.56.0 (Chromium 141.0.7390.37, Firefox build
1495).

## What changed

A pure restructuring: no format, schema, constant, rule or refusal code changes.

- `packages/persistence/src/tiered-portable.ts`, a new package entry `@lcxxvi/persistence/tiered-portable`: the 24-club
  career's portable export (V9, V10, V11, plain and streamed) and import (plain, prepared and streamed, from bytes or a
  `Blob`), moved unchanged out of `TieredWorldRepository`. Each method became a function of the same name that takes
  the repository first, for example `repo.exportPortableCurrentStreamed(id, at)` is now
  `exportPortableCurrentStreamed(repo, id, at)`; the static readers (`readPortableV9`, `readPortableV9Prepared`,
  `readPortableV10Prepared`, `readPortableV11Prepared`, `portableArchiveVersion`) take the same arguments as before.
- `apps/web/src/tiered/tiered-runtime.ts` loads that entry with `import()` in `exportCareer` and `importCareer`, so the
  worker fetches it the first time the player exports or imports. A dynamic import inside a package is refused by
  `scripts/check-boundaries.mjs` ("requires architecture review"), so the import sits in the web app, as the stage brief
  asked.
- `packages/persistence/src/tiered-internal.ts`: what the repository and the portable code both use (the prepared-import
  marks, archive and digest row preparation, the checkpoint opening hash, `assertTiered`), moved unchanged and kept off
  the package entries, so only the package's own code can mark a prepared import and `commit` still refuses one it did
  not make.
- `packages/persistence/src/zip.ts`: the stored-zip code (`makeZip`, `makeZipFromParts`, `parseZip`, `zipSourceOf`,
  `indexZip` and their helpers) moved unchanged out of `archive.ts`, which imports and re-exports it, so
  `@lcxxvi/persistence` exports the same names. Its CRC table and text coders are marked `/* @__PURE__ */`.
- `packages/persistence/src/streaming.ts`: its two tables are marked `/* @__PURE__ */`, so the bundler can leave the
  module to the chunk that uses it.
- `apps/web/vite.config.ts`: `worker: { format: "es" }`. An IIFE worker cannot be split (Vite refused the build:
  `Invalid value "iife" for option "worker.format" - UMD and IIFE output formats are not supported for code-splitting
  builds`). Every worker was already created with `type: "module"`, so the four workers now ship as ES modules; their
  code is otherwise the same.
- The three unit test files and four step 5 scripts that called the moved methods call the functions instead; no
  expectation changed.

The new chunk imports the bindings it shares from the worker's own file (`./tiered-career.worker-<hash>.js`), which a
module worker already holds in its module map, so the worker is not run twice [Inference: from the module-map rule of
the HTML standard; the UI specs below export and import after the worker has started, in both browsers].

## Chunk sizes

`npm run build`, then `node scripts/bundle-budgets.mjs --measure`, on `main` (`1e33820`; `678189e` changes only a
decision record) and on this branch (`5bbea4f`). Bytes; gzip at level 9 as the budget script measures.

| File | main raw | branch raw | change | main gzip | branch gzip | change | budget (raw / gzip) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| assets/tiered-career.worker.js | 534,701 | 512,158 | -22,543 | 158,981 | 152,211 | -6,770 | 540,000 / 160,000 |
| assets/tiered-portable.js (new) | none | 15,864 | +15,864 | none | 6,588 | +6,588 | **none** |
| assets/match.worker.js | 1,009,872 | 1,010,076 | +204 | 221,349 | 221,630 | +281 | 1,090,000 / 235,000 |
| assets/rain.worker.js | 810,660 | 810,929 | +269 | 177,069 | 177,260 | +191 | 875,000 / 195,000 |
| assets/tournament.worker.js | 839,650 | 839,925 | +275 | 178,494 | 178,731 | +237 | 900,000 / 195,000 |
| assets/main.js | 1,355,056 | 1,355,114 | +58 | 329,498 | 329,646 | +148 | 1,440,000 / 350,000 |
| offline-manifest.json | 1,677 | 1,720 | +43 | 642 | 654 | +12 | **1,700** / 700 |
| sw.js | 3,742 | 3,780 | +38 | 1,535 | 1,552 | +17 | 4,000 / 1,700 |
| total:worker | 3,194,883 | 3,173,088 | -21,795 | 735,893 | 729,832 | -6,061 | 3,470,000 / 795,000 |
| total:script (files) | 2,127,755 (9) | 2,143,715 (10) | +15,960 | 548,528 | 555,281 | +6,753 | 2,250,000 / 580,000 (**9 files**) |
| total:precache (files) | 6,920,492 (33) | 6,914,662 (34) | -5,830 | 1,921,215 | 1,921,898 | +683 | 7,540,000 / 2,100,000 (37 files) |

The three-tier worker now has 7,789 bytes of gzip headroom (was 1,019) and 27,842 raw (was 5,299). The other workers grow
by 191 to 281 gzip bytes from the ES output format; `main.js` grows by 148 gzip bytes because `zip.ts` has its own text
coders [Inference: from the source; not isolated by a separate build]. Every other file is within 2 bytes of `main`.

The new chunk is fetched only on export or import: the tiered UI specs below pass, and the worker file itself no longer
contains the zip signature constants or the CRC table (checked with `grep` on the built files), while `tiered-portable`
does.

## Checks

| Check | Command | Revision | Result |
| --- | --- | --- | --- |
| Typecheck | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | `5bbea4f` | PASS (exit 0) |
| Tools typecheck | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -p tsconfig.tools.json --noEmit` | `5bbea4f` | PASS (exit 0) |
| Lint and boundaries | `npm run lint` | `5bbea4f` | PASS (exit 0; "All seven package dependency and ambient API boundaries passed") |
| Schemas | `npm run schemas:check` | `5bbea4f` | PASS (exit 0; 567 JSON Schemas verified) |
| Build | `npm run build` | `5bbea4f` | PASS (exit 0) |
| Bundle budgets | `npm run budgets:check` | `5bbea4f` | **FAIL** (exit 1), see below |
| Full unit suite | `npx vitest run --maxWorkers=2` | `5bbea4f` | PASS (exit 0): 226 files, 2,113 tests, 34.8 min. A first run was stopped at 30 min by the agent tool's background time limit with 74 tests passed and none failed, and run again |
| Byte identity | see below | `5bbea4f` against `678189e` | PASS: every hash identical |
| UI, Chromium | `npx playwright test --project=chromium tests/ui/tiered-career-stage4a.spec.ts tests/ui/tiered-career-stage4b.spec.ts tests/ui/tiered-career-stage4c.spec.ts tests/ui/tiered-career-stage5a-replay.spec.ts` | `5bbea4f` | PASS, 5 of 5 (3.6 min) |
| UI, Firefox | the same with `--project=firefox` | `5bbea4f` | PASS, 5 of 5 (5.6 min) |
| Import memory, season 21 | `node --import tsx scripts/step5/tiered-proof-browser-import.ts --export <s21 V11 export> --season 21 --port 4195` | `5bbea4f` | PASS: peak PSS 658 and 681 MiB against 768 |

The UI specs ran through a local copy of `playwright.ui.config.ts` on port 4186 with results written outside the
repository, so as not to meet another agent's server on 4180; it is not committed. `tiered-career-stage4c.spec.ts`
exports a career mid-season and imports it into a fresh profile, and `tiered-career-stage4a.spec.ts` checks that the
eight-team career loads nothing of the three-tier world.

### Bundle budgets: FAIL, an owner decision

```
Bundle budgets FAIL: 4 problem(s) against docs/BUNDLE_BUDGETS.json:
  assets/tiered-portable.js raw: measured 15864 with no budget.
  assets/tiered-portable.js gzip: measured 6588 with no budget.
  offline-manifest.json raw: measured 1720 bytes, budget 1700 bytes (1.2% over).
  total:script files: measured 10 files, budget 9 files (11.1% over).
```

All four come from the one new file: its own two entries, one more line in the offline manifest, and one more script
file. A budget entry or change needs the owner, so `docs/BUNDLE_BUDGETS.json` is not changed here and
`budgets:check --update` was not run. With the script's own rule (about 10 per cent above the measurement, rounded up),
the entries would be:

| Metric | Measured | Proposed budget |
| --- | ---: | ---: |
| assets/tiered-portable.js raw | 15,864 | 18,000 |
| assets/tiered-portable.js gzip | 6,588 | 7,300 |
| offline-manifest.json raw | 1,720 | 1,900 |
| total:script files | 10 | 11 |

The three-tier worker's budget (540,000 / 160,000) is not raised. `pr-gate` runs `budgets:check`, so its static job
fails on this branch until the owner decides.

### Byte identity

A script (not committed) ran the same steps against `main` (`678189e`, calling the repository's methods) and this branch
(calling the moved functions), each in its own worktree:

- A: a fixed new career through the page runtime (`createTieredRuntime`, memory store, ids `identity-a` then
  `identity-b`, club `team-17`, two advances, every clock fixed at `2031-05-06T07:08:09.000Z`), exported (V11), imported
  from a `Blob` through `importCareer`, and the import re-exported.
- B: the stage 5E season 21 export (V11, SHA-256 `dcec79da4fa0242251ea13fa3ca30708c9028740dca6e5a8194b5ebb4057ed13`,
  69,483,979 bytes) imported from a `Blob` into a memory store and re-exported.

Rows hashed are every row the store holds for the imported save, sorted by store and key, as JSON.

| SHA-256 | main `678189e` | branch `5bbea4f` |
| --- | --- | --- |
| A: V11 export (966,381 bytes) | `4b93563d71ad5846...62bf27` | `4b93563d71ad5846...62bf27` |
| A: rows the import stored (13) | `4a6f632fdbba8320...04d626` | `4a6f632fdbba8320...04d626` |
| A: re-export of the import | `01e9477f64b918f3...47d` | `01e9477f64b918f3...47d` |
| B: rows the season 21 import stored (1,491) | `fb68e3110fe09526...a17e5d` | `fb68e3110fe09526...a17e5d` |
| B: re-export (69,483,995 bytes) | `6823b787b9a69731...db2a2` | `6823b787b9a69731...db2a2` |

Full hashes: A export `4b93563d71ad58469ff953fe9194232f685efb0d7801e51d4d4994279362bf27`, A rows
`4a6f632fdbba83201849050ca3c274682151ad2e54cdfaf3db5d0b42be04d626`, A re-export
`01e9477f64b918f350237c21d7348048226fd076bd71ca438463f23a639a347d`, B rows
`fb68e3110fe0952628780d84cca98b6b95c4dfaf949c28e43c62f09110a17e5d`, B re-export
`6823b787b9a69731c0c6ceed67edbac47eb3b52cb194d4200cf28ea6647db2a2`.

The stage 5E and 5F unit tests (`tests/unit/tiered-user-match.test.ts`, `tests/unit/zip-index.test.ts`) and the other
export tests (`tiered-persistence`, `tiered-match-day`, `streaming-career-export`) also passed on their own, 62 of 62,
before the move to the runtime; they are in the full suite above.

### Import memory

`scripts/step5/tiered-proof-browser-import.ts` imports the season 21 V11 export through the career screen in a fresh
Chromium profile and samples the browser's process-tree PSS. Same machine, same file, runs one after another:

| Build | Run | Peak PSS (MiB) | Before | After | Import time | Verdict |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| branch `5bbea4f` | 1 | 658 | 299 | 640 | 70 s | PASS |
| branch `5bbea4f` | 2 | 681 | 357 | 637 | 83 s | PASS |
| main `678189e` | 1 | 638 | 362 | 635 | 103 s | PASS |
| main `678189e` | 2 | 696 | 359 | 628 | 95 s | PASS |

Budget 768 MiB (budget 8). The branch's peaks lie inside main's run-to-run spread, so the streamed import keeps 5F's
memory [Inference: from four runs; no more were made]. The status after each import read "Season 21 (2047), tier 2.",
with no page errors.

## Not run here

- The whole browser suite and the Windows legs: hosted CI (`verify.yml` on the branch).
- A browser soak of a long career with export and import every season.
