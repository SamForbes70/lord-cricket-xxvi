# Split unit gates in the full suite, 14 December 2026

Owner decision 70 (7 December 2026, recorded on branch `step7/scouted-estimates` in `docs/decisions/OWNER_DECISIONS_2026-12-07.md`, not yet on `main`): "Split the long unit gates. The pass07a unit gate (2,400 s limit) and the Windows core unit gate (2,700 s limit) are run in parallel parts, as pr-gate's unit shards already are. Every test still runs and the time limits are not raised."

Branch `ci/split-unit-gates`, pull request #290 (draft). CI, tooling and docs only: no game, engine, model, data, save format or bundle budget change, and `pr-gate.yml` is unchanged.

## Why

On `main` at `678189e` (verify run 49112701065, 13 December 2026):

| Gate | Elapsed | Limit | Headroom |
| --- | --- | --- | --- |
| pass07a `unit` (in `scripts/verify.mjs`) | 2,374,981 ms | 2,400,000 ms | 25 s |
| Windows core leg `unit` step (in `scripts/owner-acceptance.mjs`) | 2,098,296 ms | 2,700,000 ms | 602 s |

That run passed 2,113 unit tests in 226 files, none skipped (pass07a `unitEvidence`).

## What changed

**Shard plan.** Both gates use the four file groups pr-gate's `unit (i/4)` shards already use: `partitionUnitFiles` in `scripts/ci-pr-gate.mjs` places the files, longest measured first, into the group with the least time so far, by the seconds in `scripts/ci-unit-weights.json`. A new helper, `unitShardFiles(i)`, names shard i's files for every caller, so the three workflows split the suite the same way.

**Why separate runners, not parallel processes in one job.** The unit gate already runs Vitest with `--maxWorkers=2` on a 4-vCPU runner, and [the Windows unit budget record](../../verification-pass07a/WINDOWS_UNIT_BUDGET_2026-12-02.md) asks that the worker count not be raised without reading it first. A second Vitest process in the same job would share the same cores and memory, which is the same as raising the workers. A job matrix adds whole runners, matches pr-gate, and reuses its measured partition.

**Linux (`verify.yml`).**

- `pass07a-gates`: the old `pass07a` job, unchanged except that `npm run verify:07a` runs with `LCXXVI_UNIT_GATE=sharded`. `scripts/verify.mjs` then runs every gate but `unit` and records `unit` as `SHARDED`; `scripts/verify-pass07a.mjs` accepts the other 15 gates and writes a new record version, `LC_PASS_07A_VERIFICATION_V2`, with `unitGate: "SHARDED"` and milestone `COMPLETE_IF_UNIT_SHARDS_PASS`. Any other failing gate still fails the job, as before.
- `pass07a-unit (1/4)` to `(4/4)`: `node scripts/verify.mjs --unit-shard=<i>` runs the installation, build and unit gates, the unit gate with the same arguments and the same 2,400,000 ms limit, on shard i's files only. It fails unless the shard ran exactly its planned files (Vitest's file filters match by substring, so the run's JSON report is compared with the plan) and every test passed, none skipped. It writes `LC_PASS_07A_UNIT_SHARD_V1` to a job output. Job limit 60 minutes (new; the default was 360).
- `pass07a`: the aggregate, which keeps the check name. `node scripts/ci-evidence.mjs --combine-pass07a` fails unless both jobs succeeded, every shard record is from this commit, passed with the 2,400,000 ms limit and no skipped test, ran all its planned files, and the four shards together ran as many files as `tests/unit` holds (`LC_CI_PASS07A_AGGREGATE_V1`).

**Windows (`verify.yml`, `scripts/acceptance-scope.mjs`).**

- New legs `windows-acceptance (unit-1)` to `(unit-4)` run `build` and the `unit` step with shard i's files appended, the same Vitest arguments and the same 2,700,000 ms limit, and the same exact-files check. The `core` leg no longer runs `unit`; everything else in it is unchanged.
- `windows-browser-acceptance` keeps its name. The leg record is now `LC_CI_LEG_SUMMARY_V2` (adds files run and files planned per command) and the aggregate `LC_CI_EVIDENCE_AGGREGATE_V2`: besides the old checks it fails unless every unit leg ran all its planned files and the unit legs together ran every unit file.
- The save-durations diagnostic step now runs on the two browser legs only, as it did before (it had run on every leg but core).

**Unchanged.** Run with no option (as on the owner's PC or locally), `npm run verify:07a` and `node scripts/owner-acceptance.mjs` still run the whole unit suite in one step and write the V1 records. No time limit was raised anywhere; the unit limits are now named constants checked by tests. No test was skipped, quarantined or deleted.

## Required check names

`gh api repos/SamForbes70/lord-cricket-xxvi/branches/main/protection` (14 December 2026) returned `required_status_checks.contexts: []` and `checks: []`; `gh api repos/SamForbes70/lord-cricket-xxvi/rulesets` returned `[]`. No status check is required today. Nothing was changed.

| Workflow | Before | After |
| --- | --- | --- |
| verify | `pass07a` | `pass07a` (aggregate, same name), `pass07a-gates`, `pass07a-unit (1/4)` to `(4/4)` |
| verify | `windows-acceptance (core)`, `(chromium)`, `(firefox)` | the same three, plus `windows-acceptance (unit-1)` to `(unit-4)` |
| verify | `windows-browser-acceptance` | `windows-browser-acceptance` (same name) |
| pr-gate | `static-checks`, `unit (1/4)` to `(4/4)`, `browser-smoke`, `pr-gate` | unchanged |

## Shard counts against the unsharded suite

Test counts by `npx vitest list --json` (collection only) on `0a1756f` in a Linux container, then by the hosted runs:

| Shard | Files | Tests (list) | Tests (pass07a-unit, CI) | Tests (Windows unit leg, CI) |
| --- | --- | --- | --- | --- |
| 1 | 55 | 744 | 744 | 744 |
| 2 | 57 | 569 | 569 | 569 |
| 3 | 57 | 408 | 408 | 408 |
| 4 | 57 | 413 | 413 | 413 |
| Total | 226 | 2,134 | 2,134 | 2,134 |
| Unsharded | 226 | 2,134 (`npx vitest list`, whole suite) | | |

The 226 files are distinct: every file is in exactly one shard. The suite on `main` (`678189e`) ran 2,113 tests in 226 files; this branch adds 21 tests to the three CI script test files (`acceptance-scope.test.ts` 7 to 8, `ci-evidence.test.ts` 25 to 42, `ci-pr-gate.test.ts` 6 to 9, by `npx vitest list` on each revision), and 2,113 + 21 = 2,134.

## CI durations against limits

Verify run 49180187950 on `0a1756f` (`gh workflow run verify.yml --ref ci/split-unit-gates`):

| Part | Runner CPU | Unit gate elapsed | Limit | Job wall clock |
| --- | --- | --- | --- | --- |
| `pass07a-unit (1/4)` | Linux | 323,411 ms | 2,400,000 ms | 6 min 17 s |
| `pass07a-unit (2/4)` | Linux | 397,993 ms | 2,400,000 ms | 7 min 26 s |
| `pass07a-unit (3/4)` | Linux | 456,174 ms | 2,400,000 ms | 8 min 34 s |
| `pass07a-unit (4/4)` | Linux | 447,325 ms | 2,400,000 ms | 8 min 18 s |
| `windows-acceptance (unit-1)` | AMD EPYC 9V74 | 444,864 ms | 2,700,000 ms | 8 min 42 s |
| `windows-acceptance (unit-2)` | AMD EPYC 7763 | 717,625 ms | 2,700,000 ms | 13 min 33 s |
| `windows-acceptance (unit-3)` | AMD EPYC 7763 | 816,023 ms | 2,700,000 ms | 15 min 16 s |
| `windows-acceptance (unit-4)` | AMD EPYC 7763 | 690,576 ms | 2,700,000 ms | 13 min 10 s |

The slowest Linux shard used 19% of its limit and the slowest Windows unit leg 30%. `pass07a-gates` took 6 min 58 s (smoke gate 119,267 ms of 660,000 ms) and `windows-acceptance (core)` 3 min 27 s. The `pass07a` check reported at 23:49:42 UTC, 8 min 46 s after the run started; on `main` the single `pass07a` job took 51 min 25 s. Runner speed varies between runs ([Inference] the Linux shards ran faster per file than the single job on `main`, which may be runner variance as well as the split; one run does not separate the two).

The browser legs are unchanged: `windows-acceptance (chromium)` took 74 min 17 s and `(firefox)` 85 min 50 s (match-ui 4,029,010 ms and 4,676,470 ms of 8,400,000 ms), so the whole run took 86 min against 96 min 30 s for `main` run 49112701065, where the Firefox leg was also the last to finish. `windows-browser-acceptance` (`LC_CI_EVIDENCE_AGGREGATE_V2`) passed with no problems: the unit legs ran 2,134 tests in 226 of 226 files, and both browsers passed the same counts (match-ui 191, career 12, research-browser 15, performance-observations 2).

## Checks

| Check | Command | Revision | Result |
| --- | --- | --- | --- |
| Compile | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | `678189e` base, then the branch | PASS (exit 0) |
| Typecheck | `npm run typecheck` | `0a1756f` working tree | PASS (exit 0) |
| Lint | `npm run lint` | `0a1756f` working tree | PASS (exit 0) |
| Changed CI script tests | `npx vitest run tests/unit/ci-pr-gate.test.ts tests/unit/ci-evidence.test.ts tests/unit/acceptance-scope.test.ts` | `0a1756f` working tree | PASS, 59 tests |
| Test count, whole suite | `npx vitest list --json=<file> --maxWorkers=2` | `0a1756f` working tree | PASS, 2,134 tests in 226 files |
| One shard locally | `LCXXVI_VERIFY_DIR=<scratch> node scripts/verify.mjs --unit-shard=3` | `0a1756f` (started on the identical working tree just before the commit) | PASS, 408 tests in 57 of 57 files, 582,986 ms of 2,400,000 ms |
| Gates mode locally | `LCXXVI_UNIT_GATE=sharded npm run verify:07a` | | NOT RUN: Playwright browsers are not installed in the container; hosted `pass07a-gates` ran it |
| Full suite on the branch | `gh workflow run verify.yml --ref ci/split-unit-gates`, run 49180187950 | `0a1756f` | PASS: all 13 jobs success; `pass07a` aggregate PASS (2,134 tests, 226 of 226 files); `pass07a-gates` record V2 PASS with 15 gates PASS and `unit` SHARDED; `windows-browser-acceptance` PASS |
| pr-gate on the pull request | run 49180221430 | `0a1756f` | PASS (all seven jobs success) |
| Full unit suite unsharded on hosted CI | | | NOT RUN on this branch; the comparison uses `main` run 49112701065 and `npx vitest list` |

## Notes for the reviewer

- `main` moved to `0fcd3b4` (#289) while the run was in progress. `git merge-tree` reports a clean merge; #289 changes three existing unit test files and adds none, so the shard file lists are unchanged. The verify run above is on `0a1756f`, not on a merge with `0fcd3b4`. This record was added in a later docs-only commit.
- `scripts/ci-unit-weights.json` is unchanged; the Windows unit legs show the same groups are less even on Windows (445 s to 816 s). If a group nears its limit, refresh the weights as `docs/VERIFICATION_GUIDE.md` describes.
- No re-runs were made.

## Five parts, 30 December 2026

The unit suite now runs in five parts instead of four in every hosted workflow (`UNIT_SHARDS` in `scripts/ci-pr-gate.mjs`), and the measured seconds in `scripts/ci-unit-weights.json` are refreshed. The sections above describe the first split and are kept as they were.

**Why.** On pull request #422 at `9cc890e`, `unit (4/4)` was cancelled at pr-gate's 20 minute job limit after all 719 of its tests had passed, and passed in 13 min 25 s when run again. In the same run `unit (1/4)` took 19 min 14 s and `unit (3/4)` 18 min 54 s. No time limit is raised and no test is removed or skipped.

| | Four parts | Five parts |
| --- | --- | --- |
| Measured file seconds in the longest part, refreshed weights, two workers | about 1,710 | 1,368 |
| Unit test files | 311 | 311 |

Hosted runner speed varies, so the pull request that made this change records the job times it got.
