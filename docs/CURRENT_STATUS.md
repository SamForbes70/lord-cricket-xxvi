# Current game and acceptance status

## Current state, 24 December 2026

Checked against `main` at `a0c2e00`. The table of stages, the remaining work and the risks, as they stood on 22 December, are in [COMPLETION_REVIEW_2026-12-22.md](COMPLETION_REVIEW_2026-12-22.md).

- **Merged since the entries below were written:** the three-tier career (plan step 5, #266 to #286), the auction room (step 6, #292), scouting, targets, drop-out and renewals (step 7, #289 to #305), morale, traits and press (8A #311, 8B #318, 8C #346), Australian domestic names (#314), the pitch report (9A, #329), save safety (11A, #330), the WebView2 window (11B and 11C, #338) and the Player Editor for exhibitions (E2a, #331 and #337). New three-tier careers now start on world state V20.
- **Merged on 23 and 24 December:** Player Editor careers (E2b, #353), recovery of a damaged three-tier save (#357), the Settings reset fix (#359) and wash-outs in three-tier careers (9B, #360), whose 320-season soak and 21-season import passed ([build note](pavilion/step9/STAGE9B_WASHOUTS.md)).
- **Models for new games:** `calibrated-t20-04` (T20 exhibitions with the world's clubs), `calibrated-t20-03` (other T20 play), `calibrated-odi-01` (one-day), `synthetic-alpha-01` (five-day). No model passes every calibration check.
- **Human evidence:** none recorded. Stage 16 parts 1 to 3 and stage 11D are NOT RUN.

## State of 20 November 2026, with additions to 18 December

Kept as written, except that merge states were corrected on 22 December. "Full suites left to CI" describes the build session; each pull request was merged later.


- **Latest published release:** `main` at `ff8284a`, published as the GitHub Release `alpha-2026-11-19`. It holds none of the December work. How to play it: [HOW_TO_PLAY.md](HOW_TO_PLAY.md).

- **Added on 19 November:** captain's highlights (bounded passages with plans in limited-overs exhibitions, managed T20 fixtures and two close-finish scenarios), rival captains with observable tendencies and an opt-in match-aware opponent, a match-day selection room in career, and the Pavilion redesign. This is the owner's own work with other AI tools (#90, #91, #92), reviewed and integrated with one fix in #93. Checked by automated browser runs only; no human playtest yet.

- **Optional Australian domestic names for the three-tier career: merged as #314 (17 December 2026).** Under the owner's decisions of 17 December, a new three-tier career can be started with the Australian domestic names (`australian-domestic-names-24-01`, file `packages/data/worlds/australian-domestic-names-24-01.json`) instead of the fictional names. **This optional layer uses altered names of real Australian domestic clubs and players and is not fictional.** The default world stays fictional: `fictional-tiers-24-01`, its pins, hashes, seeds and the fictional-name check are unchanged, and every existing save and every new career without the choice is unchanged. The layer is presentation only: club, ground and player names, each club's listed competition, gender and listed captain, and each starting player's list id, competition, gender and contract status, keyed to the fictional world's ids. Ratings, roles and results are the game's own (where the list's role differs from the game's, the game's role is shown). The listed captain is shown as information only; the game's captain is chosen as before. New versions: world state V16 (V15 with a reference to the layer), its match-day save, stored opening V7 and export V17. The match screen, its commentary and scorecard, the replay viewer and "Why?" show the layer's names too, swapped at display time, so the roster packs, hashes and saves keep the fictional names. Players made during a career (youth, new free agents) keep their generated names. Agent checks in a Linux container: unit tests, a four-season soak of a V16 career (the same results as a V15 career of the same seed, squads 18 to 20, no club below the floor) and a headless Chromium run; not run in Firefox or on the owner's PC; full suites left to CI.
- **Stage 8C, press conferences for the three-tier career: merged as #346 (19 December 2026).** Under owner items 172, 173 and 177 to 181, after each of the managed club's 14 tier matches a season the press asks one or two questions (the result, then a drawn topic; the season target in round 1 and the run-in), three answers each, which move players' morale a little within season caps; computer clubs answer by a public-information rule. New versions: morale state V3, press record V1 (match-day save only), world state V18, stored opening V9, export V19; V17 careers are offered a one-way upgrade at a season opening. The budget raise was approved by the owner. Agent checks in a Linux container: unit tests, a Chromium test and a reduced soak ([build note](pavilion/step8/STAGE8C_PRESS.md)); not run in Firefox or on the owner's PC.
- **Stage 8B, personality traits for the three-tier career: merged as #318 (18 December 2026).** Under owner items 154 to 165, every player of a new three-tier career gets five traits at three levels (temperament, ambition, loyalty, leadership, sociability), drawn from the base seed and player id, which act only through morale: mood swings, how tier moves, titles, captaincy, pay and friends matter, "Wants to play at a higher level", the renewal refusal chance (4 points either way), friendships, leaders-first captains with a +2 for young players under a Natural leader, and friendships that sour and rivalries that mend. No rating, selection term, development or wage changes. The managed club sees its own players' traits; others are revealed from saved scouting; computer clubs never read other clubs' traits. New versions: morale state V2, renewal record V3, world state V17 (with an optional name layer reference), stored opening V8, export V18; V15 and V16 careers are offered a one-way upgrade at a season opening. The budget raise was approved by the owner. Agent checks in a Linux container: unit tests, Chromium tests, import memory 629 MiB of 768, and a soak of twelve twenty-season jobs, all finished before the merge ([build note](pavilion/step8/STAGE8B_TRAITS.md)); not run in Firefox or on the owner's PC.
- **Built and merged on `main`:** V0.1; Stages 2 to 10; Stage 11, player and manager stories (#64); Stage 12, scenario challenges (#65, #72); Stage 14's rules for exhibitions: super overs (#67, #68, #73), rain-shortened matches (#76, #78, #79) and player reviews (#80); and Stage 15's fictional parts: tournaments (#69, #74), user-made competitions (#81), crests (#82), tours (#83), auctions (#84), and tour and auction matches playable by the player (#86).
- **Parked or blocked:** Stage 13, historical scenarios, is parked (no licensed data source). Stage 14's empirical calibration (`RES-001` to `RES-003`) stays `BLOCKED_EXTERNAL`. The model was then `synthetic-alpha-01` / `SYNTHETIC_ALPHA` only; see the current state above.
- **Stage 16** was passed by the owner's direct instruction on 18 November 2026, with none of its four parts run ([record](verification-stage16/OWNER_DIRECTION_2026-11-18.md)). Parts 1 to 3 (owner-PC measurements, observed playtest, screen-reader walkthrough) are still NOT RUN and need the owner.
- **Stage 16 part 4, long-career soak: run by an agent on 2 December 2026, FAIL** ([report](verification-stage16/LONG_CAREER_SOAK.md), revision `063a447`, Linux container, production IndexedDB repositories on fake-indexeddb). Two seeds, 20 seasons each: every save, reload, replay, competition and player-lifecycle check passed, but from season 9 the career cannot be exported (`LC_PERSISTENT_WORLD_MATCH_EVENT_ARCHIVE_TOTAL_SIZE_EXCEEDED`: the 128 MB archive ceiling is counted on raw bytes when reading and importing, on compressed bytes when writing), so the checklist's export and import at season 20 fails. This does not change the Stage 16 record, and the owner's own browser soak remains NOT RUN.
- **Soak defect D1 fix: merged as #229 (2 December 2026).** Under owner decision A1 ([record](decisions/OWNER_DECISIONS_2026-12-02.md), [ADR 042](decisions/ADR-042-ARCHIVE-LIMIT-STORED-BYTES.md)) the 128 MB archive ceiling counts stored (compressed) bytes on every path, and a failed archive-list read shows `LC_CAREER_ARCHIVE_LIST_UNAVAILABLE` instead of an empty list. No new export version; an older build refuses a long export made by this one (owner-accepted). Agent re-run of the soak on seed `stage16-soak-a` ([addendum](verification-stage16/LONG_CAREER_SOAK_ADDENDUM_2026-12-02.md)): export and import identical every season from 1 to 15 (229 MB raw, 50 MB stored at season 15), world state hashes unchanged; then the soak's Node process ran out of memory (4 GiB heap) in season 16, so season 20 is still not shown and the second seed was not re-run. Stage 16 is still not verified: parts 1 to 3 need the owner.
- **Streaming career export and import: merged as #236 (3 December 2026).** Under the owner's decision 5 of 3 December ([record](decisions/OWNER_DECISIONS_2026-12-03.md), [ADR 044](decisions/ADR-044-STREAMING-CAREER-EXPORT.md)) export and import handle one match archive at a time instead of the whole career's archives. The export file is byte-identical with `main` (same SHA-256 for the same career at seasons 1, 4, 8, 12 and 16); no new version. Agent re-run of the soak on seed `stage16-soak-a` ([addendum](verification-stage16/LONG_CAREER_SOAK_ADDENDUM_2026-12-03.md)): PASS, 20 of 20 seasons with export, import, reload and every check after each (306.9 MB raw, 66.2 MB stored at season 20), world state hashes unchanged through season 15, 0 breaks, 4 GiB heap not raised; the heap an import adds stayed at 67 to 277 MiB in every season, where `main` added 196 MiB at season 1 rising to 845 MiB at season 8. This is an agent's run in a Linux container on fake-indexeddb, not a browser measurement. Stage 16 is still not verified: parts 1 to 3 need the owner, the owner's own browser soak is NOT RUN, and the second seed was not re-run.
- **P1 item 1, 2D match canvas: merged as #223 (2 December 2026).** An animated top-down view of each ball at the top of the field panel: the delivery, the shot towards the fielders in the ADR-041 convention, the field, the batters running, and boundaries and wickets ([design note](design/MATCH_CANVAS_2D.md)). Display only: corpus and determinism vectors unchanged. Measured by an agent in headless Chromium in a Linux container (not the owner's PC): unthrottled, 57.8 to 60 fps per ball and 12 to 44 ms from the worker's reply to the first frame (none of 40 balls over 150 ms); under four times CPU throttling, 51 to 57 fps and 1 to 2 balls in 25 over 150 ms. Not run in Firefox or on real hardware; full suites left to CI.
- **P1 item 2, "Why did that happen?" delivery inspector: merged as #225 (2 December 2026).** A **Why?** button on each ball of the live match commentary and of a career match replay opens a dialog with the inputs the engine read for that ball, the chance of each result before it, each random step the engine drew and what was drawn ([design note](design/DELIVERY_INSPECTOR.md)). Recomputed from the recorded events and checked against the trace hash the engine recorded for the ball; read only. Covers T20 (`synthetic-alpha-01`, `calibrated-t20-03`, roster matches, career replays) and one-day matches; red-ball matches show the ball as unavailable, and super overs and rain-shortened matches are not tested. Corpus and determinism vectors unchanged ([hash evidence](verification-p1/delivery-inspector/hash-evidence.json)). Checked by an agent in headless Chromium in a Linux container; not run in Firefox, on the owner's PC or with a real screen reader; full suites left to CI.
- **One-day autopilot V2 (`LC_ODI_FIXTURE_CAPTAIN_V2`): research and policy module, merged as #238 (3 December 2026).** Owner decision 4 of 3 December (pull request #235). Registered before any run ([record](pavilion/stage-d/D1_ODI_AUTOPILOT_V2.md)), fitted on the D1 fitting seeds and measured on 2,000 matches an arm. On the research candidate s4b-3 it is within ±5% of real train ODIs on 24 of 41 metrics (the current autopilot: 8; the tactical captain: 25), first innings 269 against 266 real and bowled out 34% against 33%. On `synthetic-alpha-01` it fails the registered gate (within ±5% on no metric), so #238 did not wire it into the game; new one-day tournaments, tours and auctions have used it on `calibrated-odi-01` since #242. Older one-day matches and saves keep the unchanged V1 autopilot, shown byte-identical on the one-day and T20 corpora. No engine, model, random-stream or persisted-format change; no ADR. Not checked in a browser.
- **Calibrated one-day model `calibrated-odi-01`: merged as #239 (3 December 2026).** Owner decisions of 1 and 3 December. The D1 stage 4 candidate s4b-3 is released, unchanged, as a registered model with pinned pack hashes ([ADR 045](decisions/ADR-045-GAMEPLAY-MODEL-ONE-DAY.md)), for **new one-day exhibitions with the world's clubs only**; new versions `LC_ODI_SETUP_V2`, export `LC_ARCHIVE_V9_ODI_GAMEPLAY_MODEL` and super-over record `LC_ODI_SUPER_OVER_RECORD_V2`. Every existing match, save, export, tournament and fixture stays on `synthetic-alpha-01`, shown byte-identical (T20 corpus, a 300-match one-day corpus, vectors, generator and probability checks, one-day files written by main). Measured in the real engine on 2,000 matches an arm, identical match for match to the research: within ±5% of real ODIs on 25 of 41 metrics (train) and 20 of 41 (validation) with the tactical captain. **The holdout was read once, after the model was frozen: 17 of 41 within ±5% with the captain (15 with the one-day autopilot V2), a fail against the ±5% band**, published in [D1_ODI_CALIBRATION.md](pavilion/stage-d/D1_ODI_CALIBRATION.md) section 7a. The owner accepted the captain's remaining misses for release (3 December, decision 3); no criterion is marked passed. One-day tournaments, tours and auctions followed in #242, and imported-roster, rain and scenario matches in #248. Checked by an agent in headless Chromium in a Linux container; not in Firefox or on the owner's PC; full suites left to CI.
- **One-day tournaments, tours and auctions on `calibrated-odi-01` with the one-day autopilot V2: merged as #242 (3 December 2026).** The second one-day rollout step ([ADR 046](decisions/ADR-046-GAMEPLAY-MODEL-ONE-DAY-TOURNAMENTS.md)). A new one-day run is stored as `LC_TOURNAMENT_RUN_V3` (model, hash and `LC_ODI_FIXTURE_CAPTAIN_V2`); every match of it is on the model, its computer-run fixtures with autopilot V2 for both sides; the player's own match keeps the tactical captain for the computer's side. Tour and auction fixtures use the new roster set-up `LC_ODI_ROSTER_SETUP_V3` and export `LC_ARCHIVE_V10_ODI_ROSTER_GAMEPLAY_MODEL`. Existing one-day runs stay on synthetic-alpha-01 with autopilot V1: three runs, their records and two part-way exports written by main at `2e2b98e` continue to main's results and stored bytes, in unit tests and in a browser. The T20 corpus and the 300-match one-day corpus are byte-identical to main. One-day rain, imported-roster and scenario matches followed in #248. Checked by an agent in headless Chromium in a Linux container; not in Firefox or on the owner's PC; full suites left to CI.
- **P1 item 3, tactical directives stage 1: merged as #234 (2 December 2026).** Under the owner's decisions C1, C5 and C6 ([record](decisions/OWNER_DECISIONS_2026-12-02.md)): standing orders per batter (tempo by phase or a role, rotate, protect or farm the strike), for the side (target a bowler, see one off) and per bowler (spell plan, short-ball quota, at most one short ball an over), set from a new "Standing orders" panel in the tactics area and compiled into the ordinary plan commands before each ball; the **Why?** dialog names the order behind a ball's plan. New standalone T20 exhibitions only; their computer captain is the new `LC_T20_TACTICAL_CAPTAIN_V7`; every older match keeps V6. New versions: `LC_DIRECTIVE_JOURNAL_V1` and export `LC_ARCHIVE_V8_DIRECTIVES` ([ADR 043](decisions/ADR-043-TACTICAL-DIRECTIVES-STAGE1.md)). No model, engine or random-stream change: corpus and determinism vectors unchanged ([hash evidence](verification-p1/tactical-directives/hash-evidence.json)). Measured by an agent on `calibrated-t20-03`, 1,000 matches an arm: V7 against V6 +0.022 match points (+0.006 to +0.039); no directive beats V7 at 95% ([design 9c](design/TACTICAL_DIRECTIVES.md)). Bowling-line and death-yorker orders followed in #258 on `calibrated-t20-04`; field and one-day directives are not built; careers, tournaments and scenarios are not covered. Checked in headless Chromium in a Linux container only; not in Firefox, on the owner's PC or with a screen reader; full suites left to CI.
- **P1 item 4, match audio: merged to main in pull request #227 (2 December 2026).** An audit of the match's sound, then a bounded upgrade ([design note](design/MATCH_AUDIO_P1.md)): each ball's sound now follows its recorded contact (keeper's gloves, block, push, middled, lofted, edge) and each wicket its dismissal (stumps and bails, pad and appeal, catch, run out); crowd swells with applause and a groan for a dropped catch; one mixer with a limiter, so cues, stings and the crowd bed cannot clip and the bed ducks under wickets, boundaries and narration; a crowd bed that follows the phase of play, waits for the first click and has its own switch; and the last ball of an over keeps its own sound before the bell. All synthesised in the browser (no audio files; +13,453 bytes of build). No music (owner decision, CD-043). Display and audio only: determinism vectors unchanged. Nobody has listened to it (no audio output in the container); checked by an agent in headless Chromium and Firefox in a Linux container.
- **Stage 17:** released by the owner on 19 November 2026 as `alpha-2026-11-19`; record `LC_RELEASE_RECORD_V2` in [release-2026-11-18/](release-2026-11-18/RELEASE_RECORD.json) (the folder keeps its first date).
- **Evidence:** hosted CI: a fast Linux and Chromium gate on every pull request, and the full suite (Linux, and Windows with Chromium and Firefox; the Windows core leg builds and smoke-tests the EXE) on every push to `main`, nightly and on demand ([VERIFICATION_GUIDE.md](VERIFICATION_GUIDE.md)); and Linux containers. Nothing has been run on macOS or Safari. Last full local unit run: 884 tests passed on #86's head (`7a2840b`).
- **Owner actions still open:** finish branch protection (required checks and no admin bypass are still off); see [BRANCH_PROTECTION.md](BRANCH_PROTECTION.md). The paused agents are to be ignored (owner direction, 18 November 2026).

The sections below are kept as written on earlier dates.

## Earlier state, 13 November 2026

**V0.1 is closed (`main` `f7ee054`).** The owner accepted it; every V01 backlog item is `DONE` and RES-001 to RES-003 stay `BLOCKED_EXTERNAL`. The performance, owner-PC and screen-reader gates are **owner declared with no measurement or observation stored in this repository** ([OWNER_DECISIONS_2026-11-13.md](OWNER_DECISIONS_2026-11-13.md)). Five commits that reached `main` without review were reviewed afterwards ([REVIEW_2026-11-13.md](REVIEW_2026-11-13.md)). The model stays `synthetic-alpha-01` / `SYNTHETIC_ALPHA`.

**Stage 2 (Persistent multi-season world) is `accepted` on `main` (`161e781`, 14 November 2026)**, **Stage 3 (Player lifecycle and youth pathway) is `accepted` on `main` (`1fc2175`, 14 November 2026)**, **Stage 4 (Contracts, budgets and recruitment) is `accepted` on `main` (`3e6a026`, 15 November 2026)**, **Stage 5 (Tactical briefings and feedback) is `accepted` on `main` (`4fa82d8`, 15 November 2026)**, **Stage 6 (Live field and highlight pacing) is `accepted` on `main` (`031abd3`, 15 November 2026)**, and **Stage 7 (Contextual text commentary) is `accepted` on `main` (`S07-01`, 15 November 2026)** ([OWNER_DECISIONS_2026-11-13.md](OWNER_DECISIONS_2026-11-13.md), [MASTER_BUILD_LEDGER.md](MASTER_BUILD_LEDGER.md), [verification-stage02-persistent-world/REPORT.md](verification-stage02-persistent-world/REPORT.md), [verification-stage03-player-lifecycle/REPORT.md](verification-stage03-player-lifecycle/REPORT.md), [verification-stage04-squad-economy/REPORT.md](verification-stage04-squad-economy/REPORT.md), [verification-stage05-tactical-briefings/REPORT.md](verification-stage05-tactical-briefings/REPORT.md), [verification-stage06-live-field-highlights/REPORT.md](verification-stage06-live-field-highlights/REPORT.md), [verification-stage07-contextual-commentary/REPORT.md](verification-stage07-contextual-commentary/REPORT.md), [PLAYTEST_SCRIPT_STAGE05.md](PLAYTEST_SCRIPT_STAGE05.md), [NEXT_PASS.md](NEXT_PASS.md), [HANDOVER.md](HANDOVER.md)). **Stage 8 (Optional sound and narration)** is `accepted` on `main` (`S08-01`, 16 November 2026: [OWNER_DECISIONS_2026-11-13.md](OWNER_DECISIONS_2026-11-13.md), [verification-stage08-optional-sound/REPORT.md](verification-stage08-optional-sound/REPORT.md), [MASTER_BUILD_LEDGER.md](MASTER_BUILD_LEDGER.md)). **Stage 9 (Historical statistics and leaderboards)** is `accepted` on `main` (`S09-01`, 16 November 2026: [OWNER_DECISIONS_2026-11-13.md](OWNER_DECISIONS_2026-11-13.md), [verification-stage09-historical-stats/REPORT.md](verification-stage09-historical-stats/REPORT.md), [MASTER_BUILD_LEDGER.md](MASTER_BUILD_LEDGER.md)). **Stage 10 (Match and season awards)** is `accepted` on `main` (`S10-01`, 16 November 2026: [OWNER_DECISIONS_2026-11-13.md](OWNER_DECISIONS_2026-11-13.md), [verification-stage10-match-season-awards/REPORT.md](verification-stage10-match-season-awards/REPORT.md), [MASTER_BUILD_LEDGER.md](MASTER_BUILD_LEDGER.md)). The **Windows double-click & zero-dependency `.NET` portable launcher** (`Play-Lord-Cricket.bat`, `tools/windows/*`, `LordCricketLauncher.cs`) is also `accepted` on `main` (16 November 2026). Next eligible slice: **Stage 11 (Player and manager stories)** (`S11-01`; see [ROADMAP_AND_AI_GUIDE.md](ROADMAP_AND_AI_GUIDE.md)). The sections below are history and keep their original scope; where they say something is incomplete or pending, this section supersedes them.

For the release record and owner gates, read [NEXT_PASS.md](NEXT_PASS.md) and [RELEASE_RECORD.json](release-v01/RELEASE_RECORD.json). [The 11 November 2026 GitHub audit](GITHUB_AUDIT_2026-11-11.md) is retained as a historical snapshot; earlier PR lists below retain their original scope.

Lord Cricket XXVI is a playable single-season management alpha.
Main includes merged PR #2, capability reconciliation from PR #4 and the scenario harness from PR #5.
PR #3 merged as `4aa71d9` after integration with `b4aceda`. Historical simulation and save boundaries remain intact.
The accepted gameplay model remains `synthetic-alpha-01` / `SYNTHETIC_ALPHA`.
M7 quality validation remains synthetic only, and M8 release acceptance rests on owner-declared gates (performance, owner PC, screen reader) with no measurement stored here.

## Active V0.1 delivery

The owner adopted [the standing brief](STANDING_DEVELOPMENT_BRIEF.md) on 30 October 2026.
[The delivery plan](V01_DELIVERY_PLAN.md) records seven batches and a separate empirical research track.
Batch 1 records authority, scope reconciliation and review of research commit `b93bccb`.
PR #15 merged player pages and pre-match pitch inspection.
PR #16 merged edited names and colours for new careers and exhibitions.
Matches in all three formats and portable saves retain the edited copy.
PR #17 merged imported-roster exhibitions and a T20 career as `3afec43`.
PR #18 merged 115% text scale and persistent match preferences as `4aeb41b`.
New roster packs are limited to 8 MiB; complete portable archives are limited to 20 MiB.
PR #20 completed settings and player-navigation acceptance.
PR #19 added durable command acknowledgements.
PR #21 merged bounded simulation controls.
PR #22 merged safe cancellation and committed event-range reporting.
PR #23 merged granular T20 decision delegation as `753db53`.
The delegation journal carries selected categories in saves and archives.
PR #24 merged match continuity across management navigation as `4ef85a7`.
PR #28 merged scorecard export and print.
PR #30 merged manual career copies.
PR #39 (`2c742fb`) merged durable managed-match recovery (`V01-011`), PR #40 (`877ead2`) integrated incremental analytics, charts, diagnostic export and delivery-sequence docs, and PR #41 (`77e1160`) recorded confirmed reference-hardware budgets 1 to 7.
On branch `codex/v01-closure`, remaining V0.1 engineering slices (`V01-021` to `V01-027`, `V01-029`, plus the automated 8-budget harness for `V01-028`, `150%` Firefox/Chromium vertical layout headroom, and slot-scoped managed-binding isolation) are implemented and verified; `V01-011`, `V01-028`, owner-PC execution and V0.1 milestone acceptance remain gated on explicit owner sign-off. See [MANAGED_MATCH_RECOVERY.md](MANAGED_MATCH_RECOVERY.md), [verification-v01-batch7-diagnostics/REPORT.md](verification-v01-batch7-diagnostics/REPORT.md) and [release-v01/RELEASE_RECORD.json](release-v01/RELEASE_RECORD.json).
Test counts quoted in these documents are branch-specific and not additive. A count is only meaningful with the revision it was measured on.
PR #25 merged cross-format match analytics as `3846282`.
The [batch 2 report](verification-v01-batch2/REPORT.md) records the previous slice.
The [world editing report](verification-v01-world-editing/REPORT.md) records this slice.
A labelled synthetic-alpha release remains distinct from empirical model promotion.

## Latest acceptance and M7K verification

PR #12 merged as `b755034` after four passing Linux and Windows checks.
It fixes career acceptance waits and adds a delayed-save regression with durable reload checks.
[The completion report](verification-m7k/completion/REPORT.md) records the latest work and remaining evidence gates.
The recorded M7K completion run passed 645 TypeScript tests and 94 Python tests.
The roster work later passed 679 local unit tests and four hosted Linux and Windows checks.
Research browser acceptance now checks all seven engineering fixtures in both physical-end orientations.
These synthetic expectations remain separate from complete historical source fixtures.
The source audit verifies 69 events across 65 matches; the refreshed forward inventory still contains 18 candidates.
[The owner-PC collector](LOCAL_ACCEPTANCE_COLLECTOR.md) runs local acceptance without opening existing browser profiles.
Cloud and hosted runs remain separate from owner-PC and reference-laptop acceptance.

## Steps 2 to 6 acceptance review

[The acceptance review](verification-m7k/acceptance-review/REPORT.md) adds executable intake for complete historical fixture packets.
It checks every expected prefix against ledger execution, replay and checkpoint recovery.
A broader all-format men's archive still supplies only 18 forward-dated T20 candidates before eligibility checks.
Historical decisions, sufficient untouched data and qualifying hardware measurements remain missing.
Overall M7K acceptance remains incomplete; gameplay promotion remains unauthorised.

## Implemented product

The game provides eight fictional teams and 160 players.
T20, ODI and five-day red-ball exhibitions use documented custom rules.
The T20 career supports 14 rounds, 56 fixtures, interactive/simulated managed matches, training, condition and statistics.
Local saves, checkpoints, replay verification and `.lcxxvi` export/import are implemented.
Optional T20 tactical captain delegation is distinct from the fixture autopilot.

DLS, limited-overs rain, prediction, super overs and DRS are not enabled.
Multi-season careers (Stage 2), player ageing, development, retirement and youth (Stage 3), and domestic contracts, wage budgets, free agency and recruitment (Stage 4) are implemented; see [HANDOVER.md](HANDOVER.md). Transfers between clubs happen through free agency only; there are no transfer fees, cash finances or international management.
No empirical-realism or complete ICC-conformity claim accompanies the custom game rules.
[CAPABILITY_MATRIX.md](CAPABILITY_MATRIX.md) records the full current boundary.

## Accepted evidence and remaining limits

Recorded baseline/follow-up runs pass 538 TypeScript unit tests, 72 Python research tests and 167 schema checks.
Those runs also pass scoring/vector gates, 23 browser smoke tests and a complete 56-fixture season.
Recorded Windows runs pass six match UI tests and four portable career tests across Chromium and Firefox.
Linux browser evidence covers the repaired layouts, long names, replay, formats, persistence and career paths.
These counts refer to their recorded commands, rather than a new combined run of every suite.

Sam installed and built the app on Windows, then reported a complete match in Edge.
The match, layout and repeated replay checks pass by owner report.
The owner-archive comparison passes 23 manifest hashes, 894 historical source files and 16 HTTP asset checks.
Simulation-worker and persistence-module bytes agree with the original release.

The latest supplied owner-PC run passed 609 unit tests and all six match UI tests.
Its career suite passed three tests and failed Firefox's five-second save assertion.
PR #12 fixes that assertion; the updated owner-PC result has not been supplied.
Individual human metadata and some separate checklist observations remain NOT RECORDED.
Reference-hardware performance budgets and empirical model promotion remain unaccepted.
[ACCEPTANCE_RECONCILIATION.md](ACCEPTANCE_RECONCILIATION.md) records those distinctions and issue #1's residual gate.

## M7K and PR review

The owner authorised M7K research preparation on 26 October 2026.
[PR #3](https://github.com/SamForbes70/lord-cricket-xxvi/pull/3) records research preparation, rather than gameplay integration.
Its integrated head `0b0d410` passed four checks across push and PR workflows before the merge.
The review verifies 31 committed evidence hashes and identifies no blocking implementation defect.
The review covers the selector, provenance checks, CI and research-only capability boundary.
It does not independently adjudicate a cricket incident.
[pr3-review.json](verification-status-quality/pr3-review.json) retains exact check links and review limits.

PR #3 contains the 69-case worksheet, 45 representative observed signatures and source evidence.
Its integration with `b4aceda` retains both Linux Python check steps and the 542-test TypeScript suite.
Fresh local integration results are retained under `verification-m7k/integration-main/`.
Eleven event hashes across seven matches match the historical register.
Two priority cases have independent published corroboration, but zero source-derived fixtures have adjudication approval.
M7K has not integrated a new production scorer, ledger, save version or gameplay model.

## Immediate engineering activities

The earlier status assessment recorded these four activities:

1. Review PR #3 and its CI, preserving its research-only boundary.
2. Reconcile capability descriptions, including the inaccurate exhibition footer.
3. Reconcile baseline acceptance, human evidence and the owner-PC automation gap.
4. Run a fixed-seed scoring-quality diagnostic without changing coefficients.

[STATUS_AND_QUALITY_REPORT.md](STATUS_AND_QUALITY_REPORT.md) records the implementation and fresh diagnostic results.
The source protocol and evidence are retained under `verification-status-quality/`.
Historical acceptance reports remain dated snapshots, with links to this current status.

## Next development boundary

Exceptional-event review and ordinary scoring-quality diagnosis remain separate tracks.
Reviewed fixtures must precede production-capable v2 scorer integration.
New model/rule versions must preserve historical saves and exact v1 replay.
Empirical evaluation requires a new untouched cohort and explicit thresholds, rather than reused development holdout data.
The owner authorised integrating and merging PR #3 as research preparation on 28 October 2026.
Production ledger acceptance, research-model promotion and release publication retain their separate gates.

## M7K source coverage follow-up

[Source context](verification-m7k/source-context/README.md) verifies all 69 registered event hashes across 65 matches and 45 observed signatures.
PR #6 merged this audit as `47c37df` after four passing CI checks.
It extends the previous 11-event batch with player identities, recorded values and neighbouring source addresses.
Source order and recorded values remain observations for review; no source case gains independent adjudication.
[Historical conditions](verification-m7k/historical-conditions/README.md) add the ICC 2012 standard T20I PDF and a qualified 2013 transcription.
Both restrict initial free-hit eligibility to foot-fault no-balls.
These sources supply rule context, rather than confirmation of match adoption or no-ball cause.
K1 requires independent decisions and applicable conditions before K2 ledger implementation.


## Scenario quality tooling

Merged PR #5 provides the [scenario quality harness](SCENARIO_QUALITY_HARNESS.md).
Its four additional tests bring the TypeScript suite to 542 tests across 31 files.
The retained default grid has 64 paired scenarios, 128 policy runs and 64 deterministic repeat checks.
The grid compares existing policies without changing gameplay coefficients or approving empirical realism.


## Isolated M7K implementation after owner confirmation

SF confirmed the presented review material on 28 October 2026 and directed implementation to continue.
[Research ledger and evaluation tools](verification-m7k/ledger/README.md) record that instruction and the implemented boundaries.
The separate tooling supplies a T20 research ledger, reconciliation, replay, journal recovery and offline evaluation reports.
Historical source records remain unchanged; six engineering fixtures supply explicit synthetic expectations.
Incident-specific fixture coverage and untouched-cohort evaluation remain incomplete. A shared research journal now supplies durable cross-innings transactions.
No candidate enters gameplay or an existing save.


## Durable transaction follow-up

PR #8 merged as `931da3b` after four passing checks.
[Shared transactions](verification-m7k/transactions/README.md) add one durable acceptance point for both innings and real-process-exit recovery tests.
Two conditional historical probes verify scorer arithmetic without claiming missing historical context.
A fresh source inventory finds 18 forward-dated matches before eligibility checks, below the required 200.
The remaining fixture and evaluation gates stay explicit; gameplay and existing saves remain unchanged.
