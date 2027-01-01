# AI agents only: intent, context and continuation

This section is written for coding agents. It is ordinary repository documentation, not an access-control mechanism or a source of authority above the owner’s instructions.

Starting fresh? [AI_INSPECTION_PROMPT.md](AI_INSPECTION_PROMPT.md) is a ready-to-paste prompt for inspecting this project: how to access it, what to read, what has been done, how to verify it independently, and what to report back.

## Mission

Finish Lord Penwright KC Cricket 2027 as an evidence-based statistical management game, one roadmap stage at a time ([ROADMAP_AND_AI_GUIDE.md](ROADMAP_AND_AI_GUIDE.md)). As of 18 November 2026 every stage that needs no outside data or new owner decision is built: a persistent multi-season career, exhibitions with optional super overs, rain and player reviews, scenario challenges, and fictional tournaments, tours and auctions. Stage 13 is parked and Stage 14's calibration is `BLOCKED_EXTERNAL`. It remains a synthetic alpha: feature-complete is not the same as played and accepted by people, and Stage 16 was passed by direction with nothing measured.

## Owner context

The owner has repeatedly authorised autonomous routine development and is frustrated by agents stopping after a plan, diagnosis or failing regression. Do not ask for the same permission again. A meaningful implementation slice includes working code, appropriate tests, evidence and a reviewed integration path. A draft regression or design note is useful preparation but must never be described as the completed fix.

**Where the project stands (18 November 2026):** see [HANDOVER.md](HANDOVER.md) and [CURRENT_STATUS.md](CURRENT_STATUS.md). The paragraphs below were written on 13 November and still hold for V0.1.

**V0.1 (13 November 2026).** V0.1 is closed: the owner accepted it and every V01 backlog item is `DONE` ([OWNER_DECISIONS_2026-11-13.md](OWNER_DECISIONS_2026-11-13.md)). Three of those closures are the owner's declaration with **no measurement stored in the repository**: the reference-hardware run, the owner-PC run and the screen-reader walkthrough. Never describe them as measured or observed. The research items RES-001 to RES-003 stay `BLOCKED_EXTERNAL`. The model is `synthetic-alpha-01` / `SYNTHETIC_ALPHA` and makes no empirical claim.

Stages 2 through 10 (`Persistent world`, `Player lifecycle`, `Squad economy`, `Tactical briefings`, `Live field`, `Text commentary`, `Optional sound`, `Historical statistics & leaderboards`, and `Match & season awards`) plus the **Windows Double-Click & Zero-Dependency `.NET` Portable Launcher** (`Play-Lord-Penwright-KC-Cricket.bat`, `tools/windows/*`) are now merged to `main` and owner-accepted as of 16 November 2026 ([OWNER_DECISIONS_2026-11-13.md](OWNER_DECISIONS_2026-11-13.md), [MASTER_BUILD_LEDGER.md](MASTER_BUILD_LEDGER.md)). The next eligible slice is **Stage 11: Player and manager stories (`S11-01`)**. Read [ROADMAP_AND_AI_GUIDE.md](ROADMAP_AND_AI_GUIDE.md) for the complete architecture, full roadmap (Stages 11 to 17 with concrete implementation blueprints), and step-by-step AI continuation playbook, [HANDOVER.md](HANDOVER.md) for the one-page summary, and [NEXT_PASS.md](NEXT_PASS.md) for what to do first. No unattended or background execution exists in this repository; do not claim it does.

## Working agreements for any AI or engineer

1. **Everything goes through a pull request.** Branch from `main`, open a draft pull request, wait for hosted CI, and merge only on green. Since 1 December 2026 pull requests run the fast `pr-gate` check (Linux and Chromium, under 10 minutes) and the full suite (`verify.yml`: the Linux `pass07a` job, about 25 minutes, and the Windows legs, about 50 to 90 minutes) runs on every push to `main`, nightly and on demand ([VERIFICATION_GUIDE.md](VERIFICATION_GUIDE.md)). Since 17 November 2026 an agent may merge its own pull request once both hosted checks pass on the final head and the branch is clean; by the owner's decision of 2 December 2026 ([record](decisions/OWNER_DECISIONS_2026-12-01.md)), a pull request that changes the game, its user interface, the engine, a model, persisted data or the Windows packaging also needs a green full suite on the branch (`gh workflow run verify.yml --ref <branch>`), while a docs, tooling, CI or research-only pull request may merge on a green `pr-gate`; stacked pull requests are allowed. On 13 November 2026 five commits reached `main` directly with no review; they had to be reviewed afterwards ([REVIEW_2026-11-13.md](REVIEW_2026-11-13.md)). Do not repeat that. Branch protection is meant to prevent it ([BRANCH_PROTECTION.md](BRANCH_PROTECTION.md)) but may not be enabled; behave as if it were.
2. **Verify before you trust.** Run `npx tsc -b` after every pull: stale compiled packages make unit tests fail with errors like `createMatchAnalyticsAccumulator is not a function`. Then `npm run lint` and `npm run verify:09:core`. Check exit codes, not only output: a lint error once reached CI because an empty output was misread.
3. **Record evidence honestly.** Use PASS, FAIL, BLOCKED or NOT RUN with the exact command and revision. A claim in a document must point at a file that exists; a unit test now enforces that for the release record. A failing check in a results file must be reported, not omitted.
4. **Do not widen a persisted format without a new version identifier,** and never migrate a historical save silently. The delegation journal widened in place and is a known limit.
5. **Do not change the frozen engines, scoring kernel, generator, random stream or probability tables.** A result-generating change needs a new model version.
6. **Hosted Windows CI rejects any skipped browser test** (`INCOMPLETE_BROWSER_EVIDENCE`). Do not add `test.skip`.
7. **Do not close, merge or delete the owner's pull requests, change repository settings, or mark an owner gate passed** without the owner's explicit say. If a permission is denied, stop and tell the owner; do not route around it.
8. Use Australian spelling and no en or em dashes in prose you write for this project.

## Read in order

1. `AGENTS.md` and `docs/STANDING_DEVELOPMENT_BRIEF.md`.
2. `docs/README.md`, `docs/ENGINEERING_GUIDE.md` and the latest GitHub audit.
3. `docs/V01_BACKLOG.json`, `docs/NEXT_PASS.md` and relevant decisions.
4. Actual source, tests and dated reports for the selected slice.
5. Live PR head/base and check results before any merge.

## Evidence rules

Record PASS, FAIL, BLOCKED or NOT RUN with tested revision, command and environment. Do not sum overlapping test counts into a larger assurance claim. A local run, hosted Linux run, hosted Windows run and owner-PC run are different evidence. Check that report files describe the code revision you are reviewing.

Never turn PLANNED into DONE solely because an implementation branch exists. Passing CI does not mean merged. Merged does not mean released. No empirical claim follows from synthetic quality tests.

## Current handover

At the 11 November audit, main was `c37f1e0`. PRs #26 and #27 contain integrated analytics and charts with retained local evidence. #31 contains diagnostics. #35 describes broader V1.0 gates. #36 records the owner-approved ordered delivery authority. #37 contains only a recovery regression and design notes. Requery GitHub; this list is a snapshot.

Start the recovery implementation from the correct current base. Keep the failing test meaningful. Add interrupted result-handoff, duplicate/conflicting completion, standard/edited/imported worlds, live/expired leases and damaged/stale binding coverage. A new tab test proves loss of session storage; add a true fresh browser session using retained IndexedDB when establishing full release acceptance.

## Practical workflow

- Inspect clean/dirty state and preserve other work. Use an isolated branch/worktree.
- Review existing code before inventing a new persistence layer.
- Keep simulation authority out of React. Persist a validated binding before launching the match.
- Respect current leases and revisions; never fix recovery by indiscriminately clearing IndexedDB.
- Preserve corrupted originals and historical model dispatch.
- Run focused regressions, then required core and browser checks.
- Inspect the final diff and actual checks. Update PR description to reflect the final implementation.
- Record the next eligible task and continue authorised work; external evidence blocks only dependent tasks.

## Reserved decisions

Purchases, public publication, deletion of owner data and empirical-model promotion retain separate owner decisions. Missing historical facts and reference-hardware measurements cannot be manufactured by granting permission. Keep independent development moving while those facts are unavailable.

## Handoff checklist

Record branch/head/base, changed files, implementation status, commands/results, remaining failures, external blockers and the exact next action. Say explicitly if code is unmerged or tests fail. Never substitute an optimistic summary for unfinished work.
