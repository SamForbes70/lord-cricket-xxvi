> **Archive.** This was `docs/HANDOVER.md` until 22 December 2026: written on 20 November, with additions to about 5 December. The text below is unchanged. It is history; the current page is [HANDOVER.md](HANDOVER.md).

# Handover, 20 November 2026

**To play the latest build:** [HOW_TO_PLAY.md](HOW_TO_PLAY.md).

One page for a person or an AI picking this project up. It points at the evidence; it does not replace it. If this page and the repository disagree, trust the repository and fix this page.

## What this is

Lord Cricket XXVI is a browser-based statistical cricket management game: a TypeScript monorepo (Vite and React web app, deterministic simulation engines, IndexedDB saves, portable `.lcxxvi` archives). It is a **fictional, synthetic alpha** (`synthetic-alpha-01`) that makes no claim its results match real cricket.

Repository (public): https://github.com/SamForbes70/lord-cricket-xxvi. Default branch `main`.

## Where it stands

**Feature-complete for what the roadmap allows without outside data.** Stabilisation is finished (#48 to #62); every stage since was built through its own pull request with green hosted CI and merged by the agent under the owner's 17 November authority.

| Stage | Status | Pull requests |
| --- | --- | --- |
| 11 Player and manager stories | Built | #64 |
| 12 Scenario challenges (8) | Built | #65, #72 |
| 13 Historical scenarios | Parked: no licensed data source | |
| 14 Rules: super overs, rain-shortened matches, player reviews (exhibitions) | Built | #67, #68, #73, #76, #78, #79, #80 |
| 14 Empirical calibration | `BLOCKED_EXTERNAL` (`RES-001` to `RES-003`) | |
| 15 Tournaments, user-made competitions, crests, tours, auctions, playable tour and auction matches | Built (image imports off, owner answer C1a) | #69, #74, #81, #82, #83, #84, #86 |
| Captaincy: captain's highlights, close finishes, rival captains, selection room, Pavilion redesign (owner's own work with other AI tools, integrated 19 November) | Built | #90, #91, #92, #93 |
| 16 Product-quality acceptance | Passed by the owner's direct instruction, none of its four parts run ([record](verification-stage16/OWNER_DIRECTION_2026-11-18.md)) | #85 |
| 17 Release | Published by the owner on 19 November 2026: [`alpha-2026-11-19`](https://github.com/SamForbes70/lord-cricket-xxvi/releases/tag/alpha-2026-11-19), from `main` at `ff8284a`; record in [release-2026-11-18/](release-2026-11-18/RELEASE_RECORD.json) | #85, #87, #94 |

**Gameplay model (29 November 2026):** the owner approved `calibrated-t20-01` for new T20 games. The versioned foundation (`LC_T20_SETUP_V2`) is in [GAMEPLAY_MODEL_V2_2026-11-29.md](GAMEPLAY_MODEL_V2_2026-11-29.md); from rollout step 2 (branch `stage-c/rollout-quick-match`), new standalone T20 exhibitions (with their super overs) and the six T20 scenario challenges use `calibrated-t20-03`; new careers followed (ADR 037), then new T20 tournaments, tours and auctions (ADR 038), new T20 rain and player-review exhibitions (ADR 039) and new imported-roster T20 exhibitions (ADR 040). Older careers, tournaments, rain matches and imported-roster matches, one-day tournaments, one-day rain matches, one-day and red-ball matches stay on synthetic-alpha-01; that record lists the remaining rollout steps. **One-day (3 December 2026, pull request #239, merged):** new one-day exhibitions with the world's clubs use `calibrated-odi-01` ([ADR 045](decisions/ADR-045-GAMEPLAY-MODEL-ONE-DAY.md)); its one holdout read was a fail against the ±5% band (17 of 41), published in [D1_ODI_CALIBRATION.md](pavilion/stage-d/D1_ODI_CALIBRATION.md) section 7a. **Second one-day step (pull request #242, merged):** new one-day tournaments, tours and auctions use `calibrated-odi-01` with the one-day autopilot V2 for computer-run matches (`LC_TOURNAMENT_RUN_V3`, [ADR 046](decisions/ADR-046-GAMEPLAY-MODEL-ONE-DAY-TOURNAMENTS.md)); existing one-day runs stay on synthetic-alpha-01. **Remaining one-day paths (branch `feat/one-day-rollout-remaining`, draft pull request, not merged):** new one-day rain and player-review exhibitions (`LC_EXTRA_RULES_RECORD_V3`), new imported-roster one-day exhibitions (the existing `LC_ODI_ROSTER_SETUP_V3`) and the four one-day scenario challenges (`LC_SCENARIO_CHALLENGE_V3`, played to their checkpoint by the one-day autopilot V2) use `calibrated-odi-01` ([ADR 047](decisions/ADR-047-GAMEPLAY-MODEL-ONE-DAY-REMAINING.md)); every saved one-day match keeps its model. **Fourth T20 model (4 December 2026, branch `stage-c/calibrated-t20-04-release`):** new T20 exhibitions with the world's clubs use `calibrated-t20-04` (field contract 02, spell predictability, the off-stump line channel; [ADR 048](decisions/ADR-048-GAMEPLAY-MODEL-T20-04.md)), which fails A1, A2 and A3 on train as the owner accepted on 4 December; its one holdout read was a fail (3 of 32 metrics within ±5%, against 5 for `-03`; 7 of 8 ratios, against 5), published in [C6_CALIBRATED_T20_04_RELEASE.md](pavilion/stage-c/C6_CALIBRATED_T20_04_RELEASE.md) section 4. Its likely total and win chance read its own tables, measured before release as the owner chose on 4 December (option B; same record, section 5); its post-match notes are not measured on it yet. Scenarios, imported-roster exhibitions, careers, tournaments and rain matches stay on `calibrated-t20-03`; #252 merged at `5c81b05`. **Bowling-line and death-yorker standing orders (owner decision 4 of 4 December; branch `feat/directives-bowling-line-yorker`, draft pull request, not merged):** on a `calibrated-t20-04` match the player can order the off-stump line for every bowler and every ball, and every ball a yorker or no yorkers for pace bowlers in overs 16 to 20; the leg line stays off ([ADR 049](decisions/ADR-049-DIRECTIVES-BOWLING-LINE-DEATH-YORKERS.md)). They need `LC_DIRECTIVE_JOURNAL_V2` and the new export `LC_ARCHIVE_V12_T20_EXHIBITION_DIRECTIVES`; every other journal and export is unchanged. Red-ball matches stay on synthetic-alpha-01.

**Owner actions still open:**

- **Branch protection is partly on** (checked 20 November 2026): pull requests are required and force pushes and deletion are blocked, but no status checks are required and admins can bypass it. Add `pr-gate` as the required check (not `pass07a` or `windows-browser-acceptance`, which since the 1 December CI split run only on `main` and would never report on a pull request) and turn on "Do not allow bypassing" ([BRANCH_PROTECTION.md](BRANCH_PROTECTION.md)).
- **Leftover branches:** `feat/captains-pavilion` (#92, closed: its code is on `main` through #93), `feat/windows-native-portable-verified` (an older Windows launcher that `main` has replaced; merging it would remove newer launcher code), `audit/2026-11-16` and `docs/reconcile-stage5-documentation` (their pull requests are closed). They can be deleted.

Done: the release is published (19 November); #44, #46 and #47 are closed as superseded (19 November); #92 is closed, its work being on `main` through #93 (20 November). Start new work from `main`. The paused agents are to be ignored (owner direction, 18 November 2026).

**Creative production (Directive 05):** [creative production report](pavilion/creative/CREATIVE_PRODUCTION_REPORT.md), an AI self-score of 58 of 100 against a target of 85, not acceptance; human testing outstanding.

**Biggest risk:** nobody has played this build on the owner's PC. Every measurement is from hosted CI and Linux containers; the Stage 16 playtest, memory budget and screen-reader walkthrough were not run. An agent ran the long-career soak in a Linux container on 2 December 2026: it failed, because from season 9 a career cannot be exported ([report](verification-stage16/LONG_CAREER_SOAK.md)). The fix (owner decision A1, [ADR 042](decisions/ADR-042-ARCHIVE-LIMIT-STORED-BYTES.md), merged as #229) exported and imported every season to 15 in a re-run, then the soak process ran out of memory in season 16 ([addendum](verification-stage16/LONG_CAREER_SOAK_ADDENDUM_2026-12-02.md)). Streaming export and import ([ADR 044](decisions/ADR-044-STREAMING-CAREER-EXPORT.md), merged as #236) passed all 20 seasons on one seed with flat import memory and an export byte-identical with `main` ([addendum](verification-stage16/LONG_CAREER_SOAK_ADDENDUM_2026-12-03.md)); on 4 December an agent's run of the second seed, `stage16-soak-b`, on `main` at `88cc418` also passed all 20 seasons with export, import and reload every season, 0 breaks and world state hashes identical to the 2 December run ([addendum](verification-stage16/LONG_CAREER_SOAK_ADDENDUM_2026-12-04_SEED_B.md)); the owner's browser soak is not run. A short playtest of the release is the most useful next step.

### Stabilisation history (16 November 2026, kept as written)


**The project was in stabilisation.** On 16 November 2026 the owner directed: "Get what we currently have as excellent, then we will finish the full game." No new features until the phased plan in [AUDIT_2026-11-16.md](AUDIT_2026-11-16.md) is complete and reviewed. Decisions: [OWNER_DECISIONS_2026-11-13.md](OWNER_DECISIONS_2026-11-13.md) (16 November entry).

Stages 2 to 10 were pushed straight to `main` (14 to 16 November) with hosted CI failing on every commit. The owner has confirmed their acceptance; that is not a CI pass.

| Stage | Commit on `main` |
| --- | --- |
| V0.1 single-season game | closed 13 Nov (`f7ee054`) |
| 2 Persistent multi-season world | `161e781` |
| 3 Player lifecycle and youth | `1fc2175` |
| 4 Contracts, budgets and recruitment | `cf24121` |
| 5 Tactical briefings | `4fa82d8` |
| 6 Live 2D field and highlights | `031abd3` |
| 7 Contextual text commentary | `3762ed3` |
| 8 Optional sound and narration | `d02e899` |
| 9 Historical statistics | `9e4ea36` |
| 10 Match and season awards | `c40a908` (acceptance note `8517205`) |
| Windows launcher and EXE builder | `b66bc60` |

### Stabilisation pull requests (stacked; merge in order)

| PR | Phase | What it does |
| --- | --- | --- |
| #48 | 1 | Hosted CI green: time limits fitted to measured runs; four failing browser specs fixed (three real bugs); yielding long horizons; management-screen layout at 150% and 390 px |
| #49 | 2 | Safety and format integrity: no hash-trust validation shortcuts; local-only launcher shutdown; no in-place archive widening; upgrades refused during a pending match |
| #50 | 3 | Career correctness: awards from season-fixed facts; AI clubs train; locale-independent ordering |
| #51 | 4a | Scale: key-range reads, statistics only on their screen, windowed commentary |
| #52 | 4b | Long careers: match digests, compressed archive storage, compressed V4 export ([design](design/MATCH_ARCHIVE_STORAGE_V2.md)) |
| (next) | 6 | Windows EXE built and smoke-tested in CI; documentation reconciled (this page) |

Each PR's description records its commands, tested revision and NOT RUN items.

**Owner declared, not measured:** the reference-hardware performance run, the owner-PC run and the human screen-reader walkthrough.

## Limits a newcomer must know

- **No rollback below the stabilisation builds.** An older build cannot read compressed archive rows, V4 to V8 exports, or world state V4 to V7 saves (a V5 career becomes V6 at its next season rollover, [design](pavilion/CAREER_FIXTURE_POLICY_V2.md); new careers are V7 on calibrated-t20-03, [ADR 037](decisions/ADR-037-GAMEPLAY-MODEL-CAREERS.md)), and builds from before Stage 2 list multi-season worlds as exhibition saves, which they can delete.
- **Career length:** measured over two contracts-era seasons, each season stores 3.3 MB of compressed match archives (14.4 MB raw), so the 128 MB per-world ceiling holds about 38 seasons. The world state grows about 0.9 MB a season (1.6 MB after one, 2.5 MB after two) and every commit rewrites and revalidates it, so commits slow as a career lengthens: measured median day advance 312, 433 and 558 ms in seasons 1 to 3 (audit item M1). World state V4 ([design](design/WORLD_STATE_HISTORY_V4.md), pull request after #54) caps the embedded roster packs at two for new careers: from season 3 the lifecycle stops growing about 420 KB a season, and the measured season-3 median fell from 576 to 539 ms. Completed seasons are now validated once instead of on every commit, which brings season 3 to 470 ms. World state V5 ([design](design/WORLD_STATE_V5_SEASON_REFS.md)) hashes and stores finished seasons by reference: about 24 ms and 333 KB less per save for each finished season. V3 and V4 careers can be copied forward into V5 from the career screen. The current season, economy and lifecycle still grow with the career.
- **Frozen code:** the match engines still sort with `localeCompare`; changing them needs the owner's approval.
- **Concurrent agents:** Copilot, "Agent Zero" and "Lord Cricket Engineer" have written to this repository. The owner paused them on 17 November 2026 and on 18 November directed that they be ignored ([decision](OWNER_DECISIONS_2026-11-13.md)); `AGENTS.md` still tells any agent that reads it to stop.
- **Branch protection:** the owner will apply it ([BRANCH_PROTECTION.md](BRANCH_PROTECTION.md)).

## Run it

You need Node.js 22.12 or later (Python 3 only for `verify:09:core`).

```bash
npm ci
npm run build
node start.mjs        # then open http://127.0.0.1:4180/
```

On Windows, double-click `Play-Lord-Cricket.bat`. To make shareable zips: `npm run package:game`, which writes to `release-packages/`. Browser saves live in the browser profile, tied to the address and port; use the in-game export to keep backups.

## Verify it

```bash
npx tsc -b                      # always first after a pull: compiled packages go stale
npm run lint
npm run verify:09:core          # schemas, build, typecheck, lint, vectors, unit tests (about 6 minutes)
npm run build
npx playwright install chromium firefox
npx playwright test --config playwright.ui.config.ts     # browser suite, about 20 minutes per browser
npx playwright test --config playwright.m4.config.ts     # real-IndexedDB persistence
node scripts/owner-acceptance.mjs --skip-install         # what hosted Windows runs, about an hour
```

Last local results (Linux, Node 22, Chromium) on #86's head `7a2840b`, 18 November 2026: `npx vitest run --maxWorkers=2` exit 0, 884 tests; Chromium `tests/ui/tournament-stage15.spec.ts` 6/6, `match.spec.ts` and `scenario-mode-stage12.spec.ts` 9/9. Firefox is not installed in the agent's container; hosted Windows CI runs it. Re-run them; do not rely on these numbers. Since 1 December 2026 hosted CI is split ([split record](verification-pass07a/CI_PR_GATE_SPLIT_2026-12-01.md)): pull requests run the fast `pr-gate` workflow (Linux and Chromium, under 10 minutes). The full suite, a Linux job (about 25 minutes) and Windows acceptance in three parallel legs (core, Chromium, Firefox; the slowest about 50 to 90 minutes) checked together by the `windows-browser-acceptance` job ([Windows split record](verification-pass07a/WINDOWS_CI_SPLIT_2026-11-26.md)), runs on every push to `main` (which also uploads the `windows-game` zip), nightly and on demand (`gh workflow run verify.yml --ref <branch>`). In a 16 GB container a full `npx tsc -b` was killed once (exit 137, container restarted); with `NODE_OPTIONS=--max-old-space-size=4096` it has completed every time since.

## Read in this order

1. [AGENTS.md](../AGENTS.md), the project rules and the current task boundary.
2. [AUDIT_2026-11-16.md](AUDIT_2026-11-16.md), the findings and the phased plan.
3. [AI_CONTINUATION.md](AI_CONTINUATION.md), including the working agreements.
4. [CURRENT_STATUS.md](CURRENT_STATUS.md), [CAPABILITY_MATRIX.md](CAPABILITY_MATRIX.md).
5. [ENGINEERING_GUIDE.md](ENGINEERING_GUIDE.md), [VERIFICATION_GUIDE.md](VERIFICATION_GUIDE.md), [../packages/persistence/README.md](../packages/persistence/README.md).
6. [MANAGED_MATCH_RECOVERY.md](MANAGED_MATCH_RECOVERY.md), [PERFORMANCE_BUDGETS.md](PERFORMANCE_BUDGETS.md), [design/MATCH_ARCHIVE_STORAGE_V2.md](design/MATCH_ARCHIVE_STORAGE_V2.md).
7. To brief another AI quickly, paste [AI_INSPECTION_PROMPT.md](AI_INSPECTION_PROMPT.md).

## Traps

- Stale `dist` folders after a pull make unit tests fail confusingly. Run `npx tsc -b` first.
- `npm run typecheck` also checks test files (`tsconfig.tools.json`); `npx tsc -b` does not.
- Windows CI fails on any skipped browser test, and the acceptance script stops at the first failing step, so a later step may never have run.
- Vitest has a fixed 60 s RPC limit: one synchronous stretch must not run that long (use the yielding horizon runners, or await a timer between whole simulated matches). Synchronous tests in a row count as one stretch; `tests/unit/event-loop-turns.ts` turns the event loop between them and names any stretch of 20 s or more ([record](verification-pass07a/WINDOWS_RPC_TIMEOUT_2026-12-05.md)).
- The pinned schema counts in `tests/unit/contracts.test.ts` and `tests/unit/scoring-fixtures.test.ts` change with every new contract schema.
- A first commit never replaces an existing save (`SAVE_ALREADY_EXISTS`); a pending career match blocks "New exhibition" and career upgrades until it is finished or abandoned.
- The Windows checkout changes line endings, so file hashes computed on Windows differ from Linux. This is not a change to a frozen file.
- Do not mark an owner gate passed, change repository settings or merge the owner's pull requests without the owner's say.
