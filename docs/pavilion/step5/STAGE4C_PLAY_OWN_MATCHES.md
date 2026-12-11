# Plan step 5, stage 4C: playing your own tier matches

Branch `step5/interface-c`, from `main` at `cd792f4`. Inputs: the owner's items 34 and 35 (`docs/decisions/OWNER_DECISIONS_2026-12-07.md`, 10 December), the stage 4A report (`STAGE4A_PLAY_AND_SAVING.md`), the stage 4B report (`STAGE4B_SCREENS.md`) and the eight-team career's match flow.

**Headline.** In a new three-tier career the user picks the XI for the club's tier fixtures and plays them on the eight-team match screen, or leaves them to the computer. A match the user plays completes as `USER_MATCH` in a new tier match completion version. Every other match is played as before and stays `OFFSCREEN`. Internationals stay simulated. A career played all on auto gives every pinned season hash of stages 3B part 2 and 3C. A career with user matches is deterministic for the same inputs, and a mid-season export imported elsewhere ends the season on the same hashes. Old saves stay on their own version and keep playing on auto.

## What was built

| Area | Files |
| --- | --- |
| Contracts | `packages/contracts/src/tiered-world.ts`, `tiered-world-state.ts`, `tiered-persistence.ts`, `tiered-match-day.ts`: the new versions below. |
| Simulation | `packages/simulation/src/tiered-match.ts`: `tieredUserEleven` (the XI the user picked, checked and ordered by policy V2) and `playUserTierFixture` (checks the finished match and turns it into a completion V2). `tiered-season.ts`: a season can take one user match and reports the start of each day. `tiered-world-state.ts`: world state V9, `prepareTieredUserMatch`, `tieredUserMatchFixtureId`, a user match in `playTieredWorldToNextMatchDayAsync`, record V2 and season state V2. |
| Persistence | `packages/persistence/src/tiered-world.ts`: V9 saves and record V2 rows; export V10 (`exportPortableV10Streamed`) and `importPortableStreamed`, which reads V9 or V10. Export V9 is unchanged and still only takes a world state V8 opening. |
| Web | `apps/web/src/tiered/TieredCareerApp.tsx`: the XI picker, "Play match", "Pick for me", the match settings, export at any time and import from the club picker. `tiered-runtime.ts` and `tiered-career.worker.ts`: `PREPARE` (the match launch) and `APPLY` (the finished match). `apps/web/src/match/protocol.ts`: launch `LC_CAREER_USER_MATCH_LAUNCH_V6_TIERED`. `apps/web/src/main.tsx`: the match screen returns a tiered launch to `#tiered-career`. `apps/web/src/career/managed-match.ts`: `settleTieredMatches`, which applies a finished match through the durable match link. |
| Schemas | 13 new files under `packages/contracts/schemas/`. |
| Tests | `tests/unit/tiered-user-match.test.ts` (new, 10 tests, about 210 s); `tests/ui/tiered-career-stage4c.spec.ts` (new, Chromium and Firefox); `tests/ui/tiered-career-stage4a.spec.ts` (one line: export is now offered at a match day); `tests/unit/contracts.test.ts` and `tests/unit/scoring-fixtures.test.ts` (pinned counts). |
| Scripts | `scripts/step5/tiered-stage4c-measure.ts` (new); `scripts/step5/tiered-persisted-run.ts` (one type cast, as that run is world state V8); `scripts/ci-unit-weights.json` (540 s for the new test, measured locally). |

### How a user match is played

1. **Selection room.** When the save's next match day is the club's tier fixture, Home shows a tick box beside each squad player, ticked with the policy's XI. A player on international duty (or otherwise unavailable that day) cannot be ticked. "Pick for me" puts back the policy's XI. The match settings are the eight-team ones (commentary, moments, highlight pacing and motion, tactical briefings), kept in the same browser settings.
2. **Checks on the XI.** The user chooses which 11 play. Policy V2 (`selectSeasonXIV2`) run on exactly those 11 sets the batting order, keeper and captain. It refuses an XI without a keeper or with fewer than five bowling-capable players besides the keeper. The problem is shown in plain words.
3. **Match screen.** "Play match" records the eight-team durable match link and opens `#exhibition` with launch V6. The match screen is the eight-team one, loaded through its own lazy chunks; none of it is copied into the tiered chunk. "Inspect career" is hidden for a tiered match. The opposition is the computer captain.
4. **Return.** "Return result to career" goes back to `#tiered-career`. The page sends the finished session to the worker. The worker replays it from its commands (`rehydrateRosterT20Session`), checks the setup, model, both XIs and the day, and plays the rest of that match day with the user's match in place. The link is then marked applied. A match left unfinished while its fixture was played on auto is set aside, as in the eight-team career.
5. **Auto.** "Play to the next match day" still plays the club's match on auto, with the policy's XI.

### Archives and the replay viewer

The user's matches keep their full ball-by-ball archive under the existing keep rule (every match of the user's club is kept). The 4B Results screen shows "Kept in this save" for them (checked in the browser test). There is still no replay viewer on the three-tier screens. The eight-team viewer reads the eight-team career's own archive rows, so using it here needs new wiring, though no new persisted data. Not built in this stage.

## New versions and why

| Version | Why |
| --- | --- |
| `LC_T20_TIER_MATCH_COMPLETION_V2` | Completion V1 allows only `OFFSCREEN`. V2 has the same fields with source `USER_MATCH`. Only user-played matches use it; every other match stays V1. |
| `LC_T20_TIERED_SEASON_STATE_V2` (`TierSeasonBlockV2`) | A season state whose tiers may hold completion V2. Sealed only when the season has a user match; otherwise the finished season stays V1, so all-auto seasons hash as before. |
| `LC_COMPLETED_TIERED_SEASON_RECORD_V2` (`CompletedTierRecordV2`) | The finished-season record that may hold completion V2. Written for every season a world state V9 finishes, in its own row scope `COMPLETED_TIERED_SEASON_RECORD_V2`. V1 rows are never rewritten. |
| `LC_PERSISTENT_WORLD_STATE_V9_USER_MATCHES` | The V8 lifecycle V3 opening with a new version id. It marks a career that may hold user matches and record V2. New careers use it. |
| `LC_PERSISTENT_WORLD_STATE_V9_USER_MATCHES_MATCH_DAY`, `LC_TIERED_SEASON_PROGRESS_V2` | The match-day save beside a V9 opening; its progress may hold completion V2. |
| `LC_PERSISTENT_WORLD_PORTABLE_V10_WORLD_V9` | Export V10: the V9 export's files plus `stateVersion` in the manifest. It takes any of the four tiered state versions, so a match-day save can be exported (item 35). |

**Schemas.** 13 new files: `T20TierMatchCompletionV2Schema`, `TierSeasonBlockV2Schema`, `TieredSeasonStateV2CoreSchema`, `TieredSeasonStateV2Schema`, `CompletedTierRecordV2Schema`, `CompletedTieredSeasonRecordV2CoreSchema`, `CompletedTieredSeasonRecordV2Schema`, `PersistentWorldStateV9CoreSchema`, `PersistentWorldStateV9Schema`, `TieredSeasonProgressV2Schema`, `PersistentWorldStateV9MatchDayCoreSchema`, `PersistentWorldStateV9MatchDaySchema`, `PersistentWorldPortableV10ManifestSchema`. No existing schema file changed (`npm run schemas:check`: 557 verified).

**Pinned counts.** `tests/unit/contracts.test.ts`: 544 to 557 schema files, because of the 13 files above. `tests/unit/scoring-fixtures.test.ts`: 72 to 85 tiered schema names, because all 13 are exported from the tiered barrel.

## Old saves

Decision: **old saves stay on their version** (deviation 1). A world state V8 opening, a V8 match-day save and an export V9 load and play on exactly as in stage 4A, with every match on auto and record V1. They cannot hold a user match: the selection room shows availability only, with a note saying the career was saved before matches could be played. They can be exported as V10 and imported back, still V8. This is the smallest consistent option. Migrating would rewrite a historical save, which the working agreements do not allow without the owner.

Proof:

- `tests/unit/tiered-match-day.test.ts` (stage 4A's test, unchanged) passes on this branch: a V8 career played match day by match day from the store gives the pinned season 1, and its export V9 and import are byte-stable.
- `tests/unit/tiered-user-match.test.ts`, "stage 4A saves load and play on": a V8 opening is exported as V9, imported with `importPortableStreamed`, and played one match day. The result is a V8 match-day save, every completion V1 OFFSCREEN, with the same progress as the V9 career's auto match day 1. It is exported as V10, imported byte-stable and played another match day: still V8, with the same progress as the V9 career's match day 2. A user match on that save is refused (`USER_MATCHES_NOT_IN_THIS_SAVE`).
- The V8 saves this branch writes are stage 4A's saves: the V8 code paths are unchanged, and the stage 4A test's pinned season 1 still holds.

## Determinism

- **All on auto.** `tests/unit/tiered-user-match.test.ts`: a new V9 career's season 1, played match day by match day in memory, gives `c3e4f917…` (the full pinned hash), record V2 with every completion V1 OFFSCREEN, and a V9 next opening. This is the file's only full season. The measurement run below plays ten seasons of a V9 career and gives all ten pinned `careerSeasonSha256` values. The economy constant `8c3dda70…fb94b` and the stage 3 pins are unchanged (the `tiered-economy`, `tiered-season-run`, `tiered-persistence` and `tiered-depth` tests pass).
- **With user matches.** The unit test plays rounds 1 to 5 match day by match day from the store, with the user playing rounds 1, 2 and 5: a changed XI with the second keeper, the policy's XI, and an XI without the five players on international duty. The same save and match applied again give the same state. A V10 export after round 2, imported into a fresh store and continued with the same inputs (round 5 is still the user's), gives the same state at every match day. On match day 1, tiers 1 and 2 (played before the user's tier) match the auto season exactly.
- **Closing a season with a user match.** The auto season's last save, with round 1's result replaced by the user's V2 completion and re-sealed, closes on record V2 holding that one `USER_MATCH` completion and a V9 next opening. The later results in that save are not replayed, so this checks the closing step, not a played season. A full season with user matches was played in the browser run and in the first version of the unit test (see deviation 12).

## Export and import

The browser exports and imports through 4A's streamed path in the worker, with the same checks. The unit test refuses a changed V10 file (summary hash, manifest state version, a file hash, a missing file, a swapped file) and writes nothing. A V10 file is refused by the V9 reader.

**Season 10, mid-season** (seed `lcxxvi-step5-stage3b-run-v1`, club `team-17`, world state V9, all on auto):

`NODE_OPTIONS=--max-old-space-size=4096 node --expose-gc --import tsx scripts/step5/tiered-stage4c-measure.ts`

Exit 0, no failure, 30 minutes. Linux container, 4 CPUs (Xeon 2.10 GHz), 17 GB, Node 22.23.4. The store is on disk. Browser tests ran on the same machine for most of the run, so the times are indicative. Seasons 1 to 9 were played in one go, season 10 match day by match day. The ten `careerSeasonSha256` values begin `c3e4f917`, `cd3c1dd6`, `0f62d024`, `d57cb8b7`, `15d87f43`, `8408d5b9`, `b0c0a4c8`, `74f079c7`, `6f81357d`, `7c072e4e`: all ten pins. The mid-season export was taken after the matches of 2036-03-17 (the first save after the first international window). Its import, played on to the end of the season, gave `7c072e4e` again and the same next opening.

| | Stage 4A, season 10 end, export V9 | Stage 4C, season 10 opening, export V10 | Stage 4C, season 10 mid-season, export V10 |
| --- | ---: | ---: | ---: |
| File size (bytes) | 34,999,850 | 31,603,849 | 33,165,206 |
| Export (ms) | 11,989 | 11,532 | 13,937 |
| Export, peak heap (MB) | 610 | 412 | 437 |
| Import (ms) | 50,957 | 49,859 | 51,402 |
| Import, peak heap (MB) | 829 | 367 | 413 |
| Re-export of the import | same bytes apart from kind | same bytes apart from kind | same bytes apart from kind |

Stage 4A's column is its own report's figures (ten finished seasons, same machine type). The 4C files are smaller because they hold nine finished seasons plus, mid-season, part of season 10. Mid-season adds about 1.6 MB (the match-day progress and the kept archives so far), about 2.4 s to the export and about 1.5 s to the import, against the opening. The peak heaps here are lower than 4A's. 4A's ran in a process that had just done the in-memory export and import, so the two are not like for like. Heap after loading each opening (two forced collections): 87 MB (season 1's) rising to 104 MB (season 10's), and 131 MB (season 11's, after season 10 played match day by match day).

A first run of the script reported its re-export check as failed at mid-season. The script had imported with the export time as the save time, so the summary differed. A shorter run confirmed the only difference was the summary. The script now imports with the save's own title and time, as the unit test does, and the second run (the figures above) passed.

## The eight-team career is unchanged

| Check | Result |
| --- | --- |
| First save | A throwaway test (not committed) created a new eight-team career with `createInitialPersistentWorldCareerStateV3` and stage 4A's inputs (seed `stage4a-proof-seed`, ids `world-stage4a-proof` and `career-stage4a-proof`, date 2027-04-03, the third team, world state V7). Branch: revision 0, `stateSha256` `ff02d9e4…0fb5`, canonical state hash `e89ba50e…f5b0`. These are the values 4A recorded on `main`. |
| Fixtures | `npm run season:fixtures` and `npm run career:fixtures`: PASS, exit 0, tree clean afterwards. |
| Built files | `main` (`cd792f4`) and this branch built and compared with hashed names normalised. 22 files identical, including `CareerApp.js` and `RosterCareerApp.js`. `RainApp.js` and `reviews.js` differ only in minified import names. `main.js` (+268 bytes), `managed-match.js` (+682) and the match, tournament and rain workers (+221 each) differ because they hold the launch schema, which gains the tiered launch, and the return route. `TieredCareerApp.js` and `tiered-career.worker.js` are the tiered files. |
| Browser | The eight-team specs (career copy, release accessibility audit, first-load budget, offline assets, squad economy, persistent world, roster career, clubhouse navigation, display text, managed match recovery and match navigation) pass unchanged in Chromium and Firefox, including 4A's "the eight-team career starts as before and loads nothing of the three-tier world". |

## Bundle budgets

`npm run build` then `node scripts/bundle-budgets.mjs`: **PASS, exit 0, 77 metrics**, without `--update`. `docs/BUNDLE_BUDGETS.json` is unchanged.

| File | Raw (limit) | Gzip (limit) |
| --- | ---: | ---: |
| `TieredCareerApp.js` | 31,049 (32,000) | 7,985 (8,000) |
| `tiered-career.worker.js` | 515,682 (540,000) | 152,519 (160,000) |

`TieredCareerApp.js` is 15 bytes under its gzip limit. To get there the match settings list and the two notes are sent from the worker with the view, rather than written in the page.

## Checks

Commands run in `/home/user/lcxxvi-interface-c`, Linux container, 4 CPUs, Node 22.23.4. Code revision `ea2517e`; the later commits add this file and the measurement script's import fix. The session's container was replaced after `ea2517e` was pushed: the report, the script fix and the browser run were redone from the pushed branch.

| Check | Command | Result |
| --- | --- | --- |
| Build | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | PASS, exit 0 (on `cd792f4` and on this branch) |
| Typecheck, tools and tests | `npx tsc -p tsconfig.tools.json --noEmit` | PASS, exit 0 |
| Lint and boundaries | `npm run lint` | PASS, exit 0 |
| Schemas | `npm run schemas:check` | PASS, 557 schemas |
| Web build | `npm run build` | PASS, exit 0 |
| Bundle budgets | `node scripts/bundle-budgets.mjs` | PASS, 77 metrics |
| New unit tests | `npx vitest run tests/unit/tiered-user-match.test.ts` | PASS, 10 tests, 212 s (the first version took 549 s; see deviation 12) |
| Tiered and pinned tests | `npx vitest run` with `tiered-match-day`, `tiered-persistence`, `tiered-screens`, `tiered-season-run`, `tiered-world-contracts`, `tiered-economy`, `tiered-depth`, `tiered-season-components`, `tiered-world-names`, `tiered-world-pack`, `contracts` and `scoring-fixtures` | PASS, 12 files, 435 tests, 467 s |
| Season and career fixtures | `npm run season:fixtures`, `npm run career:fixtures` | PASS, exit 0, tree clean |
| Measurements | the command under "Export and import" | PASS, exit 0 (second run) |
| Browser, new spec | `npx playwright test -c playwright.ui.config.ts tests/ui/tiered-career-stage4c.spec.ts` | PASS in Chromium (1.9 min) and Firefox (2.9 min) |
| Browser, tiered and eight-team | `npx playwright test -c playwright.ui.config.ts` with the 4A, 4B and 4C tiered specs and the eight-team specs career-copy, accessibility-release-audit, first-load-budget, offline-assets, squad-economy-stage4, persistent-world-stage2, roster-career, clubhouse-navigation, display-text-scan, managed-recovery and match-navigation | PASS, 64 of 64 (32 in each browser), none skipped or flaky, 39.6 minutes |
| T20 inventory | `npm run t20:inventory` | NOT RUN: it fails on `main`, and this branch adds nothing to it |
| Hosted `pr-gate` | on `ea2517e` | PASS, run 48749936844; final head in the pull request |
| Hosted `verify.yml` | on the final head | see the pull request |

No browser test is skipped or quarantined.

## Deviations

1. **Old saves stay on their version.** World state V8 saves and V9 exports keep 4A's behaviour: every match on auto, record V1. Only careers created from now on can hold user matches. See owner question 1.
2. **The user picks which 11 play; the policy orders them.** Policy V2 run on the 11 picked sets the batting order, keeper and captain. The eight-team match screen's XI step is not shown for a tiered match. The order, keeper and captain cannot be changed by hand in this stage.
3. **The game record label stays `LC_PERSISTENT_WORLD_SAVE_V8`.** As in 4A, the checkpoint's state version tells the versions apart.
4. **The durable match link uses career kind `STANDARD`.** The tiered launch is told apart by its launch version and save id. The link's own format is unchanged.
5. **The launch's condition hash is the start of the day.** Earlier fixtures that day involve other clubs, so both XIs are the same as at the user's fixture.
6. **Match settings and notes come from the worker.** To keep `TieredCareerApp.js` within its gzip budget.
7. **Stage 4A's browser test changed one line.** It expected no export button at a match day. Export is now offered there (item 35), so it expects the button.
8. **Import is also on the club picker.** So a fresh profile can import a career without starting one first.
9. **No replay viewer on the tiered screens.** See "Archives and the replay viewer".
10. **`sealTieredMatchDayState` keeps its 4A signature.** It now also seals a V9 match-day core. Two overloads keep the V8 types for 4A's callers (`createNewTieredWorldState` without `userMatches`, and `playTieredWorldToNextMatchDayAsync` from a V8 save).
11. **The 4A comparison uses 4A's own figures.** The 4A measurement was not rerun on this machine.
12. **The new unit test was cut from 549 s to 212 s.** Its first version ran two auto seasons and a full user season with a resume to season end. Hosted `pass07a` on `1092362` (verify run 48766139317) then hit its 2,400,000 ms unit limit; on `pr-gate` the file took 357 s. The test now plays one auto season, shared by the file, and five match days with user matches. What it no longer does: play a user season to its end and compare the resumed season's `careerSeasonSha256` and record. Equal saves at every match day through round 5 still show the resume is exact, and the closing step is checked on a re-sealed save. The time limit was not changed and no test was skipped.

## Owner questions

1. **Old saves.** Should a world state V8 career be able to move to V9, so its user can play their own matches from the next season? It would be a one-way change made by the user, never silent. (Recommended: yes, at a season opening, in a later stage.)
2. **Batting order and captain.** Should the user also set the batting order, keeper and captain for a tier match, as the eight-team XI step allows? (Recommended: yes, with the eight-team XI screen, in a later stage.)
3. **Replay viewer.** Should the three-tier Results screen open the eight-team replay viewer for kept matches? It needs new wiring but no new persisted data. (Recommended: yes, in stage 5.)
