# Hosted CI split into a pull request gate and a full suite, 1 December 2026

Owner directive, Priority 0 item 3: a fast pull request gate under 10 minutes wall time, and the full suite nightly, on every push to `main` and on demand.

## Before: one workflow on every pull request and push

`verify.yml` ran every job on every pull request. Durations of the three most recent green runs on `main` (1 December 2026), from the jobs API (`completed_at` minus `started_at`):

| Job | Run 46598372635 (`dba73c1`) | Run 46585418038 (`b581103`) | Run 46576811536 (`13749a3`) |
| --- | --- | --- | --- |
| `pass07a` | 18 min | 31 min | 22 min |
| `windows-acceptance (core)` | 23 min | 29 min | 22 min |
| `windows-acceptance (chromium)` | 51 min | 51 min | 47 min |
| `windows-acceptance (firefox)` | 74 min | 89 min | 71 min |
| `windows-browser-acceptance` | under 1 min | under 1 min | under 1 min |
| Wall time (run start to last update) | 74 min | 89 min | 71 min |

Inside `pass07a` on run 46598372635, the gate times in `pass07a-results.json` (artifact `pass07a-verification`) were: `unit` 718 s, `smoke` 120 s, `build` 23 s, `typecheck` 10 s, `lint` 8 s, `world-content` 6 s, `world-smoke` 4 s and every other gate 2 s or less; the workflow steps after `verify:07a` took 16 s (M7K archive), 106 s (performance observations), 30 s (M4 persistence) and 10 s (layout). The unit suite (173 files, 1,457 tests, 1,125 s summed per file at two workers) was the critical path; its slowest files are `world-state-copy-forward.test.ts` (143 s), `squad-economy-stage4.test.ts` (125 s) and `persistent-world-stage2.test.ts` (99 s).

## After: two workflows

**`pr-gate.yml`** runs on every pull request, on Ubuntu 24.04 with Node 22, as four parallel jobs: `static-checks`, `unit (1/4)` to `unit (4/4)`, `browser-smoke` and the aggregating `pr-gate` job. `scripts/ci-pr-gate.mjs` fails a unit shard on any failed or skipped test (the same `vitestEvidence` check as `verify.mjs`), fails a browser run on any skipped or flaky test (`playwrightEvidence`), and fails `pr-gate` unless every job passed and the shards together ran every file under `tests/unit`. A newer push to the same pull request cancels the older gate run.

The first gate run (46767204982, on `e8f2fea`) used Vitest's own `--shard=i/4`, which splits by file name: the shards took 522 s, 428 s, 128 s and 133 s and the run 9 min 56 s, too close to the limit. The shards are now balanced by measured time instead: `scripts/ci-unit-weights.json` holds the per-file seconds of the 50 files that took 3 s or more in run 46598372635, other files count as 2 s, and `scripts/ci-pr-gate.mjs --unit-files=<i>` assigns the longest file first to the least-loaded shard (about 330 measured seconds each). On 2 December 2026 the weights were refreshed from the gate's console-reporter times, which include `beforeAll` set-up (about 600 seconds a shard), and the suite now starts the longest files first ([unit budget record](WINDOWS_UNIT_BUDGET_2026-12-02.md)).

**`verify.yml`** keeps its jobs, steps, caching (the `npm` cache of `actions/setup-node`), Windows connection diagnostics (the NetLog collection in `owner-acceptance.mjs` and the Playwright configurations, unchanged) and check names. Only its triggers changed: `push` to `main`, a nightly `schedule` at 16:17 UTC (runs against `main`) and `workflow_dispatch` (any branch). It no longer runs on `pull_request`.

## Where every check went

Nothing was removed from the full suite: every row below still runs there exactly as before. The PR gate column says which checks now also run on every pull request.

| Check (before, all in `verify.yml` on every pull request) | Full suite (`verify.yml`) | Pull request gate (`pr-gate.yml`) |
| --- | --- | --- |
| Synthetic diagnostic summary tests (Python) | `pass07a` | `static-checks` |
| M7K review provenance tests, selection and diff | `pass07a` | `static-checks` |
| `verify:07a` gate `installation` (`npm ci`) | `pass07a` | every job (`npm ci`) |
| `verify:07a` gates `schemas`, `build`, `typecheck`, `lint` | `pass07a` | `static-checks` |
| `verify:07a` gates `fixtures`, `scorer`, `vectors`, `probability-vectors`, `generator-vectors` | `pass07a` | `static-checks` |
| `verify:07a` gate `unit` (whole Vitest suite, includes contract tests) | `pass07a` | `unit (1/4)` to `unit (4/4)` |
| `verify:07a` gate `smoke`, Chromium project | `pass07a` | `browser-smoke` |
| `verify:07a` gate `smoke`, `firefox-determinism` project | `pass07a` | full suite only |
| `verify:07a` gate `world-content` (`world:check`) | `pass07a` | `static-checks` |
| `verify:07a` gates `world-negative`, `t20-setup` (Vitest files) | `pass07a` | inside the unit shards |
| `verify:07a` gate `world-smoke` (`tests/smoke/world.spec.ts`, Chromium) | `pass07a` | `browser-smoke` (part of the Chromium smoke) |
| `verify:07a` frozen-file hashes and `pass07a-results.json` | `pass07a` | full suite only |
| Production bundle budgets | `pass07a` | `static-checks` |
| M7K isolated research archive acceptance | `pass07a` | full suite only |
| Production browser performance observations | `pass07a` | full suite only |
| M4 IndexedDB persistence, Chromium | `pass07a` | `browser-smoke` |
| Layout regressions ("desktop essential"), Chromium | `pass07a` | `browser-smoke` |
| Layout regressions ("desktop essential"), Firefox | `pass07a` | full suite only |
| Structured CI evidence (`ci-evidence.mjs --kind=linux`) and `pass07a-verification` artifact | `pass07a` | full suite only |
| Windows launcher script checks (PowerShell 5.1 and 7) | `windows-acceptance (core)` | full suite only |
| Windows core acceptance (schemas, build, typecheck, lint, fixtures, frozen world, unit, M4) | `windows-acceptance (core)` | full suite only (the Linux equivalents run in the gate) |
| EXE build, smoke test and `windows-game` package | `windows-acceptance (core)`, every push to `main` | full suite only |
| Windows Chromium UI, career, research and performance suites | `windows-acceptance (chromium)` | nine UI specs in Chromium on Linux (below) |
| Windows Firefox suites | `windows-acceptance (firefox)` | full suite only |
| Leg aggregation | `windows-browser-acceptance` | full suite only |
| Soak | none existed before the split | none |

New in the gate, not in the old Linux job: nine `tests/ui` specs in Chromium (`career-boot-status`, `first-load-budget`, `clubhouse-navigation`, `command-ack`, `rollout-step2-quick-match`, `match-report`, `recovery-notice`, `offline-assets`, `accessibility-release-audit`), chosen as the critical screens that take seconds each (2 to 17 s on hosted Windows in run 46598372635). They still run in both browsers on Windows in the full suite.

## Required checks

Read on 1 December 2026 with `gh api repos/SamForbes70/lord-cricket-xxvi/branches/main/protection`: `required_status_checks.contexts` is `[]` and `checks` is `[]`, `enforce_admins` is off, and there are no rulesets. No check is required, so no pull request is left waiting for a check that never reports. [BRANCH_PROTECTION.md](../BRANCH_PROTECTION.md) used to recommend requiring `pass07a` and `windows-browser-acceptance`; those no longer report on pull requests, so it now recommends `pr-gate`. The owner must use `pr-gate` when applying required checks; requiring either old name would block every pull request.

## Trade-off

A pull request can now merge before Firefox, Windows and the EXE have run on its code. A failure there shows on the `main` commit's full-suite run or the next nightly run. The 17 November merge authority names the full-suite checks, so until the owner says otherwise an agent merging its own pull request runs the full suite on the branch first (`gh workflow run verify.yml --ref <branch>`).

## Measured gate time

From the jobs API of the gate runs on pull request #219 (wall time is run start to the `pr-gate` job's completion; every job started within 4 s of the run):

| Job | Run 46767204982 (`e8f2fea`, Vitest `--shard`) | Run 46769159130 (`665460b`, balanced shards) |
| --- | --- | --- |
| `static-checks` | 1 min 36 s | 1 min 24 s |
| `unit (1/4)` | 9 min 34 s (334 tests, 44 files) | 4 min 17 s (279 tests, 42 files) |
| `unit (2/4)` | 8 min 3 s (507 tests, 44 files) | 4 min 46 s (390 tests, 44 files) |
| `unit (3/4)` | 2 min 54 s (347 tests, 44 files) | 5 min 56 s (447 tests, 44 files) |
| `unit (4/4)` | 2 min 58 s (273 tests, 42 files) | 4 min 48 s (346 tests, 44 files) |
| `browser-smoke` | 3 min 27 s (15 + 17 + 1 + 13 tests) | 4 min 56 s (15 + 17 + 1 + 13 tests) |
| `pr-gate` | 16 s | 7 s |
| Wall time | 9 min 56 s | 6 min 8 s |

Coverage: in both runs `pr-gate` reported 174 unit files run of 174 on disk. The shards ran 1,461 tests on `e8f2fea` and 1,462 on `665460b`: the 1,457 tests of `main` at `dba73c1` (run 46598372635) plus the four, then five, tests of the new `tests/unit/ci-pr-gate.test.ts`. No test was skipped (each shard's evidence check fails on any skipped, todo or failed test).
