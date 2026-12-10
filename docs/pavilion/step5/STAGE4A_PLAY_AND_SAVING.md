# Plan step 5, stage 4A: playing and saving the three-tier career in the web app

Branch `step5/interface-a`, from `main` at `74581c9`. Inputs: the design (`docs/design/MULTI_TIER_WORLD_AND_INTERNATIONALS.md`, sections 4.4, 6.4, 7, 8, 10 and 13), ADR 044, ADR 050, the stage reports in this folder (especially stage 3C), and the owner's decisions (`docs/decisions/OWNER_DECISIONS_2026-12-07.md`, now including the sixth answer, items 30 to 32).

**Headline.** A three-tier career can now be started from the new-career screen, played match day by match day in the web app, saved after every match day, reloaded and continued. Playing a season match day by match day gives exactly the season played in one go: the pinned season 1 `careerSeasonSha256` (`c3e4f917…`), and the same ten season hashes over a ten-season run. The export is streamed and gives the same bytes. At season 10 the streamed export took 12.0 s against 47.2 s, and the streamed import 51.0 s against 89.4 s, with the import's sampled peak heap down from 2,100 MB to 829 MB. The eight-team career is unchanged. The owner raised the bundle budgets for the new three-tier files on 10 December, keeping offline play complete (see "Bundle budgets").

This is stage 4A: playing and saving. The display work (tier tables with movement places, the international page, nationality and international statistics on player profiles, budget and cushion wording, "ball-by-ball not kept" wording) is stage 4B. The temporary display listed below is plain on purpose.

## What was built

| Area | Files |
| --- | --- |
| World choice | `apps/web/src/career/CareerApp.tsx`: a "World" choice on the new-career screen, "Eight-team league" (the default) or "Three-tier world". The eight-team choice shows today's team picker and calls today's `createCareer`, unchanged. The three-tier choice links to the three-tier screen. |
| Three-tier screen | `apps/web/src/tiered/TieredCareerApp.tsx`, loaded only on the new route `#tiered-career` (`apps/web/src/main.tsx`, `apps/web/src/route-focus.ts`). |
| Worker | `apps/web/src/tiered/tiered-career.worker.ts` and `tiered-runtime.ts`: the 24-club world, the simulation, the IndexedDB store, saving, export and import, all off the page's main thread, through the `@lcxxvi/*/tiered` entries. |
| Match-day saves | `packages/contracts/src/tiered-match-day.ts` (new persisted versions, six schemas); `packages/simulation/src/tiered-season.ts` (a season that can stop after any day and continue from a saved cursor); `packages/simulation/src/tiered-world-state.ts` (play to the next match day, close the season); `packages/persistence/src/tiered-world.ts` (validate, commit and load a match-day save). |
| Streamed export and import | `packages/persistence/src/tiered-world.ts`: `exportPortableV9Streamed`, `readPortableV9Prepared`, `importPortableV9Streamed`. `packages/persistence/src/archive.ts` now exports `makeZipFromParts`. |
| Tests | `tests/unit/tiered-match-day.test.ts` (11 tests, new); `tests/ui/tiered-career-stage4a.spec.ts` (2 tests, Chromium and Firefox, new); pinned schema counts in `tests/unit/contracts.test.ts` (544) and `tests/unit/scoring-fixtures.test.ts` (72 tiered names); `tests/unit/tiered-persistence.test.ts` reads the loaded state's opening. |
| Measurements | `scripts/step5/tiered-stage4a-measure.ts` (new); the disk store moved from `scripts/step5/tiered-persisted-run.ts` to `scripts/step5/disk-tiered-store.ts` so both scripts use it. |
| CI weights | `scripts/ci-unit-weights.json`: `tests/unit/tiered-match-day.test.ts`, 455 s, measured locally with other work running. |
| Decisions | `docs/decisions/OWNER_DECISIONS_2026-12-07.md`, "Sixth answer, 10 December", items 30 to 32. |

### Playing a three-tier season

1. **New career.** The three-tier screen lists all 24 clubs by their starting tier, with each club's home nation. Any club can be chosen. The career starts on 1 March 2027, as the stage 3 runs do, with a new world id, career id and seed.
2. **One button.** "Play to the next match day" plays every day up to and including the next day with a club fixture or an international, then saves. A season has 20 such days: 14 club rounds (days 0 to 39, three days apart) and 6 international days (13, 14, 16, 28, 29 and 31). After the last day the button reads "Close the season and start the next": it runs the rollover (promotion and relegation, the economy, the lifecycle) and saves the next season's opening.
3. **The user's club.** In 4A the user's club plays its fixtures automatically, by the same policy as every other club (deviation 1). Every other club match and every international is simulated, as before.
4. **Selection room.** A plain list of the user's squad for the next club fixture. A called-up player reads "On international duty (Nation), back for round N". N is the window's return round from the international calendar.
5. **Temporary display (plain, for 4B to replace):** the club, season, year, tier and date; matches played this season; the next fixture; the club's last three results; the user's tier table (rank, played, won, lost, tied, no result, points); the selection room list; export and import controls. No styling beyond the existing panel and team-card classes.

### Match-day saves (item 31)

Today's `LC_PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3` accepts a season's opening only, and it is not widened. A match-day save is a new persisted version beside it:

| Version | What it holds |
| --- | --- |
| `LC_PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_MATCH_DAY` (`PersistentWorldStateV8MatchDaySchema`, core `PersistentWorldStateV8MatchDayCoreSchema`) | The season's opening state exactly as stage 3C saves it, the season's progress, a revision and a hash. |
| `LC_TIERED_SEASON_PROGRESS_V1` (`TieredSeasonProgressSchema`) | The last day played and its offset, the condition state at the end of that day, the call-ups, the named national squads (`NationalSquadSchema`), the protection hits (`ProtectionHitSchema`), the club and international completions so far in play order, the digests and keep records so far (`MatchKeepRecordSchema`), and the minimum available count by club. |

**Why a new version.** The season-opening state must stay exactly what stage 3C pinned, so the progress cannot be added to it. Holding the opening unchanged inside the match-day save means the season is replayed from the same opening, and the next opening is computed the same way. The rest of the season needs only the progress: the roster packs are rebuilt from the season's world and the named squads.

**Commit and load.** The same repository, checkpoint ring, writer lease and revision checks as stage 3C. A match-day save's kept archives (the user's tier and the internationals of nations that called up a user's player) are written at the match day they are played, in the same transaction. A commit is refused if a kept archive of a played match, or of a finished season it adds, would be missing (`ARCHIVE_ROW_MISSING`). The game record's summary shows the last day played and the matches played so far. Each save increases the revision by one, so the next season's opening has a higher revision than in a season played in one go; nothing else differs.

**Checks on a match-day save.** Its schema and hash; the opening it holds, with every stage 3C check; a revision above the opening's; the season id and condition dates; the call-ups' calendar; each completion's tier, schedule, match id, ordinal, round and scheduled date; one keep record for each match played, with the keep rule applied; and a digest for exactly the matches that keep no archive. When the season is continued, the simulation checks again that the completions are exactly the fixtures due by that day, in play order, and that the named windows and squads match the call-ups.

**Proof (unit test, `tests/unit/tiered-match-day.test.ts`).** Season 1 of the pinned run is played twice: in one go, and match day by match day, committing each save and continuing from the save loaded back from the store. Both give the pinned `careerSeasonSha256` (`c3e4f917…`), the same finished-season record, the same digests and the same kept archives, and the same next opening apart from its revision. The saves fall on the 20 match days, including day 12 (just before the first window), day 16 (just after it) and day 39 (just before the rollover). Each of those three saves, parsed from its stored JSON on its own, continues to the very same following saves, and the day 39 save closes to the same next opening. Changed or re-sealed saves are refused.

### Streamed export and import (item 30)

1. **Export.** `exportPortableV9Streamed` gives the same bytes as stage 3C's export (unit test and the ten-season run). The kept archives are read one at a time, appended to a gzip stream and an incremental SHA-256, and released, as ADR 044 does. Each stored row is checked by its hash and by its season and fixture as it is read. Its event chain is not checked again here: it was checked when committed, and every import checks it (deviation 4).
2. **Import.** `readPortableV9Prepared` makes the same checks as `readPortableV9`, in the same order, with the same refusal codes (unit test on six tampered files). The match-event file is decompressed twice, chunk by chunk: first for its size, hash and lines, then to check each archive in turn and prepare its stored row. The commit then stores the prepared rows without checking or compressing each archive a second time. Prepared rows are bound to the state they were checked against and cannot be reused (`PREPARED_ARCHIVES_NOT_BOUND`).
3. **In a worker.** In the web app both run in the three-tier worker, so their checks never hold up the page.
4. **Byte-stable round trip.** The streamed import, exported again, gives the same file apart from the summary's `kind` (`IMPORTED`), as in stage 3C. The stored archive rows equal those of the in-memory import.
5. **Season openings only.** Export V9 holds a season-opening state, so a match-day save is not exported: the export is offered at a season's opening and refused otherwise (`LC_TIERED_WORLD_EXPORT_REQUIRES_SEASON_OPENING`). See owner question 2.

## New persisted versions

| Version | Status |
| --- | --- |
| `LC_PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_MATCH_DAY` | New. The match-day save. |
| `LC_TIERED_SEASON_PROGRESS_V1` | New. Only inside the match-day save. |
| `LC_PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3`, export V9, the digest set, every eight-team version | Unchanged. |

Six new schema files: `PersistentWorldStateV8MatchDayCoreSchema.json`, `PersistentWorldStateV8MatchDaySchema.json`, `TieredSeasonProgressSchema.json`, `NationalSquadSchema.json`, `ProtectionHitSchema.json`, `MatchKeepRecordSchema.json`. The pinned counts are now 544 schema files and 72 tiered schema names. Every earlier schema file is byte-identical (`npm run schemas:check`).

## Measurements

`NODE_OPTIONS=--max-old-space-size=4096 node --expose-gc --import tsx scripts/step5/tiered-stage4a-measure.ts --seasons 10 --match-day-seasons 1,3,10`

Seed `lcxxvi-step5-stage3b-run-v1`, club `team-17`, as in stage 3C. Exit 0, no failure. Linux container, 4 CPUs (Xeon 2.10 GHz), 17 GB, Node 22.23.4. The store is on disk, so the heap is the game's working set. Other work (a unit test file, a build, browser tests) ran on the same machine for part of the run, so the times are indicative. Seasons 1, 3 and 10 were played match day by match day with a save after each; the others in one go with a save at each opening.

The ten `careerSeasonSha256` values begin `c3e4f917`, `cd3c1dd6`, `0f62d024`, `d57cb8b7`, `15d87f43` (stage 3B part 2's five pinned seasons), then `8408d5b9`, `b0c0a4c8`, `74f079c7`, `6f81357d`, `7c072e4e`.

**Export and import at season 10** (after ten finished seasons; export 34,999,850 bytes). Before is stage 3C's in-memory code, after is stage 4A's streamed code, both run in this same process. Stage 3C's own figures on its machine were 33,642 ms (export), 31,799 ms (read) and 61,796 ms (import). Peak heap is `heapUsed` sampled every 20 ms without forcing a collection.

| Step | Before (ms) | After (ms) | Before, peak heap (MB) | After, peak heap (MB) |
| --- | ---: | ---: | ---: | ---: |
| Export | 47,200 | 11,989 | 651 | 610 |
| Read and check (no write) | 42,366 | 50,133 | 1,096 | 760 |
| Import (read, check and commit) | 89,350 | 50,957 | 2,100 | 829 |

The streamed export is the same bytes. The prepared read is slower than the in-memory read because it decompresses the archives twice and also prepares each stored row; the import as a whole is faster because the commit no longer checks and compresses every archive again.

**Match-day saves.**

| Season | Match-day saves | Checkpoint size (MB) | Save time, mean and most (ms) | Saving, whole season (s) | Saving, season in one go (s) |
| ---: | ---: | --- | --- | ---: | ---: |
| 1 | 20 | 3.9 to 5.0 | 907, 1,159 | 19.0 | |
| 3 | 20 | 6.5 to 7.6 | 1,434, 1,749 | 29.5 | |
| 10 | 20 | 9.9 to 11.2 | 2,071, 2,309 | 43.0 | |
| 2, 4 to 9 | | | | | 4.8 to 5.7 |

A match-day checkpoint holds the whole season opening plus the progress, so it is about the size of the opening state plus 0.5 to 1.5 MB. MB here is 1,000,000 bytes.

**Heap after loading a mid-season save** (the first save after the first window, day 16, after two forced collections): season 1, 59 MB (load 604 ms); season 3, 109 MB (load 1,258 ms); season 10, 123 MB (load 2,570 ms). After loading each season's opening: 76 MB (season 2's), 113 MB (season 4's), 132 MB (season 11's).

## The eight-team career is unchanged

| Check | Result |
| --- | --- |
| Same code path | The eight-team choice is the default. It shows the same team picker and calls the same `createCareer(teamId, stagedWorld)`. Nothing else in the eight-team code changed. |
| Fixtures | `npm run season:fixtures` and `npm run career:fixtures`: PASS, exit 0, tree clean afterwards. |
| First save | A throwaway test (not committed) created a new eight-team career through the web app's career service on `main` at `74581c9` and on this branch, with seed `stage4a-proof-seed`, ids `world-stage4a-proof` and `career-stage4a-proof`, date 2027-04-03 and the third team. Both: world state V7, revision 0, `stateSha256` `ff02d9e4…0fb5`, canonical state hash `e89ba50e…f5b0`. |
| Browser | `tests/ui/tiered-career-stage4a.spec.ts`: the eight-team start shows 8 teams with "Eight-team league" chosen, starts a career, and requests no file with "tiered" in its address. |
| Bundles | No tiered code in `assets/main.js` or `assets/CareerApp.js` (no tiered version string or world name in either). `main.js` grew by 233 bytes (the lazy route), `CareerApp.js` by 819 bytes (the world choice). |

## Bundle budgets

**Owner's choice, 10 December:** "Raise limits, keep offline (Recommended)". Recorded as item 33 in `docs/decisions/OWNER_DECISIONS_2026-12-07.md`. Every three-tier file stays in the offline precache, and `tests/ui/offline-assets.spec.ts` is unchanged.

**Reason for the change.** The three-tier mode adds a lazy screen, a worker and the 24-club world file. They load only on the three-tier path, but every new file needs a budget, and the worker, precache and other totals grow by their size. The first load and the eight-team files are unchanged.

**Budgets changed** in `docs/BUNDLE_BUDGETS.json` (bytes; before, after):

| Metric | Before | After |
| --- | ---: | ---: |
| `assets/TieredCareerApp.js` raw / gzip | none | 6,900 / 2,500 |
| `assets/tiered-career.worker.js` raw / gzip | none | 540,000 / 160,000 |
| `assets/fictional-tiers-24-01.json` raw / gzip | none | 1,030,000 / 82,000 |
| `total:worker` raw / gzip / files | 2,860,000 / 620,000 / 4 | 3,470,000 / 795,000 / 5 |
| `total:precache` raw / gzip / files | 5,840,000 / 1,820,000 / 33 | 7,540,000 / 2,100,000 / 37 |
| `total:other` raw / gzip / files | 1,700 / 700 / 2 | 1,030,000 / 82,000 / 3 |

The new values are what `node scripts/bundle-budgets.mjs --update` gave (about 10% above the measurement). The file was edited by hand to change only these. The baseline block gains six entries for the three new files at their measured sizes, because `tests/unit/bundle-budgets.test.ts` requires a baseline for every budget; no existing baseline value, `measuredOn` or `revision` changed. A full re-base was not done. After the edit, `npm run build` then `node scripts/bundle-budgets.mjs`: **PASS, exit 0, 77 metrics.**

**Possible follow-up: `main` has grown since the `6c2265c` baseline (2 December).** A full `--update` would also have raised `main.js`, `CareerApp.js` gzip, `managed-match.js`, `match.worker.js`, `rain.worker.js`, `reviews.js`, `tournament.worker.js`, `sw.js`, `offline-manifest.json` and `total:script`. All are within their current budgets today.

**What the worker held.** Before commit `3ab347a` the worker was 1,418,688 bytes. Measured from its source map (parsed locally; `npx source-map-explorer` was refused by the permission system): the 24-club world JSON inlined as text 892,390 (63%), simulation 172,865, contracts 102,800, data 67,547, zod 56,931, persistence 41,302, domain 18,509, nations JSON 13,465, noble 4,969, the runtime 4,877. The world file is pretty-printed and its bytes are pinned by the manifest hash, so it cannot be minified. About 30 to 50 KB of eight-team code comes in through package barrel imports (scenario pack 14,503, probability pack 18,943, ODI pack 3,574, custom competitions, the directive journal, tactical briefings). Removing it means changing package-internal imports. Possible follow-up work, not done in this pull request; the 30 to 50 KB figure is an estimate from the source map, unmeasured as a saving.

**Change made.** The worker now fetches the world as a separate built asset and checks it against the manifest hash as before. The worker drops to 488,407 bytes raw. The world file is still precached, so offline play is unchanged.

**Leaving tiered files out of the precache.** Possible in the offline plugin (`apps/web/vite.config.ts` precaches every built file; the service worker also caches `/assets/` files on first fetch). The desktop launcher serves the built files from disk, so desktop play offline would still work. The installed web app with no server would not open the three-tier mode offline until it had been used once online in that build. The owner chose to keep offline play complete, so it was not done.

Measured sizes (bytes), `main` at `74581c9` against this branch at `3ab347a`, with the budgets before the change:

| Metric | `main` | Branch | Budget |
| --- | ---: | ---: | ---: |
| `assets/TieredCareerApp.js` raw / gzip | none | 6,190 / 2,240 | none |
| `assets/tiered-career.worker.js` raw / gzip | none | 488,407 / 144,354 (was 1,418,629 / 218,536) | none |
| `assets/fictional-tiers-24-01.json` raw / gzip | none | 930,394 / 73,715 | none |
| `total:worker` raw | 2,659,519 | 3,147,926 | 2,860,000 (10.1% over; was 42.6%) |
| `total:worker` gzip | 576,750 | 721,104 | 620,000 (16.3% over; was 28.3%) |
| `total:precache` raw | 5,420,947 | 6,847,132 | 5,840,000 (17.2% over) |
| `total:precache` gzip | 1,679,678 | 1,900,332 | 1,820,000 (4.4% over) |
| `total:other` raw / gzip | 1,535 / 582 | 932,071 / 74,357 | 1,700 / 700 (the world file) |
| `total:script` raw / gzip | 2,093,983 / 539,859 | 2,101,352 / 542,442 | 2,250,000 / 580,000 (within) |
| `assets/main.js` raw / gzip | 1,354,509 / 329,257 | 1,354,742 / 329,338 | 1,440,000 / 350,000 (within) |
| `assets/CareerApp.js` raw / gzip | 306,120 / 77,619 | 306,939 / 77,816 | 340,000 / 85,000 (within) |

The first load of the title screen is unchanged (`tests/ui/first-load-budget.spec.ts` passes).

## Checks

Revisions: the code at `5866d86` plus the CI weights; the report commit adds this file; `3ab347a` moves the world out of the worker (build, typecheck, lint and the browser specs rerun on it). Commands run in `/home/user/lcxxvi-interface-a`.

| Check | Command | Result |
| --- | --- | --- |
| Build | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | PASS, exit 0 (also on `main` at `74581c9` after pulling) |
| Typecheck | `npm run typecheck` | PASS, exit 0 |
| Lint and boundaries | `npm run lint` | PASS, exit 0 |
| Schemas | `npm run schemas:check` | PASS, 544 schemas |
| Pinned schema counts | `npx vitest run tests/unit/contracts.test.ts tests/unit/scoring-fixtures.test.ts` | PASS, 114 tests |
| Pinned hashes | `npx vitest run tests/unit/tiered-season-run.test.ts tests/unit/tiered-persistence.test.ts tests/unit/tiered-economy.test.ts tests/unit/tiered-depth.test.ts --maxWorkers=2` | PASS, 44 tests (the stage 3A result hash, the 3B and 3C season hashes and the economy constant `8c3dda70…fb94b` unchanged) |
| New unit tests | `npx vitest run tests/unit/tiered-match-day.test.ts` | PASS, 11 tests, 455 s |
| Full unit suite | `npx vitest run --maxWorkers=2` | see the pull request description |
| Scoring fixtures | `npm run fixtures:audit`, `npm run fixtures:engine` | PASS, exit 0 |
| Vectors | `npm run vectors:check`, `npm run probability:check`, `npm run generator:check` | PASS, exit 0 |
| World | `npm run world:check`, `npm run world:check:tiers` | PASS, exit 0 |
| Season and career fixtures | `npm run season:fixtures`, `npm run career:fixtures` | PASS, exit 0, tree clean |
| Bundle budgets | `npm run build && node scripts/bundle-budgets.mjs` | PASS, exit 0, 77 metrics, after the owner's budget change (before it: FAIL, 12 problems, all from the new tiered files); `npx vitest run tests/unit/bundle-budgets.test.ts` PASS, 9 tests |
| T20 inventory | `npm run t20:inventory` | FAIL, as on `main`: the same first drifted file (`AnyExhibitionRulesRecordSchema.json`); no tracked schema file changed, none added to the inventory |
| Browser, new spec | `npx playwright test -c playwright.ui.config.ts tests/ui/tiered-career-stage4a.spec.ts` | PASS, 4 tests (2 in Chromium, 2 in Firefox); rerun at `3ab347a` with `tests/ui/offline-assets.spec.ts`: PASS, 6 tests, 1.5 min |
| Browser, career screens | `npx playwright test -c playwright.ui.config.ts --project=chromium` with `career-copy`, `display-text-scan`, `accessibility-release-audit`, `edited-world`, `persistent-world-stage2`, `first-load-budget` and `career-boot-status` | PASS, 12 tests |
| Measurements | the command under "Measurements" | PASS, exit 0 |
| Eight-team first save | throwaway test, `main` and branch | PASS, same hashes |
| Hosted `pr-gate` and `verify.yml` | on the final head | see the pull request description |

No browser test is skipped or quarantined.

## Deviations

1. **The user's club plays automatically.** The brief asks for the user's matches to be played or auto-played like the eight-team career. A match played on the match screen would be completed with source `USER_MATCH`, but the tier match completion (stage 2) allows only `OFFSCREEN`. Allowing it changes the finished-season record and export V9, so it is a persisted format beyond the match-day version. It is not built; see owner question 1. Auto-play uses the same policy as every other club, which is what keeps the seasons identical to the headless runs.
2. **The club is chosen on the three-tier screen.** The world choice is on the new-career screen, and choosing the three-tier world opens its own screen with the 24 clubs. Listing the 24 clubs on the eight-team screen would load the 24-club world on the eight-team path.
3. **The XI is picked for you.** The selection room shows availability only; the computer picks the XI by the same policy, for the same reason as deviation 1.
4. **The streamed export does not re-check event chains.** It checks each stored row by its hash and its fixture binding. The chain was checked at commit and is checked by every import. This is most of the export's speed-up.
5. **The prepared read checks the match events in two passes.** Size, hash and line rules first, then each archive. The refusal codes are the same; when a file has several faults, the one reported first can differ from the in-memory reader.
6. **A re-sealed save with invented results is not detected.** As with any local save, the hash detects damage, not a deliberate edit that re-seals. Results are checked for shape, order and binding to the schedule; checking that they are the simulation's own would mean replaying the season on every load.
7. **Revisions of a season played by match days.** Each save adds one, so the next opening's revision is 21 rather than 1 after season 1. The state hash differs only by the revision; `careerSeasonSha256` and everything else are the same.
8. **The user's top-up setting is not offered.** New three-tier careers use the default setting, as the stage 3 runs do. Contracts, training and the top-up screens are later work.
9. **Game record schema label.** The game record keeps `LC_PERSISTENT_WORLD_SAVE_V8`; only the checkpoint's state version tells a match-day save from an opening.
10. **The disk store moved.** `scripts/step5/tiered-persisted-run.ts` now imports it from `scripts/step5/disk-tiered-store.ts`; its behaviour is unchanged.
11. **The world file is fetched, not inlined.** The tiered worker loads the 24-club world as a separate built asset and checks its hash against the manifest, to keep the worker small. The eight-team browser test also checks that this file is not requested.
12. **Budget baseline entries.** The owner's change raised budgets only, but the budget file's own test needs a baseline entry for each budget, so six baseline entries were added for the three new files. No existing entry changed.

## Owner questions

1. **Playing the user's own tier matches.** Should the user play their club's fixtures on the match screen, as in the eight-team career? That needs a tier match completion that allows `USER_MATCH`, and so a new finished-season record version and a new export version (V10). (Recommended: yes, in a later stage, with those new versions.)
2. **Export in mid-season.** Export V9 holds season openings only, so a three-tier career can be exported only at a season's start. Should a later stage add an export version for match-day saves? (Recommended: yes, with the version in question 1.)
3. **Bundle budgets.** Answered on 10 December: "Raise limits, keep offline (Recommended)" (item 33). Budgets changed as listed under "Bundle budgets".
4. **Match-day save size.** Every match-day save rewrites the whole season opening (10 to 11 MB at season 10, about 2 s), 20 times a season. Should a later stage save the opening once a season and only the progress at each match day? That would be another persisted version. (Recommended: measure in the stage 5 20-season soak first.)
5. **Import peak memory.** The streamed import's sampled peak heap was 829 MB headless at season 10, against 2,100 MB before. It is sampled without forcing collections, so the live set is lower, but it is above the 768 MiB application budget stage 3C quoted. Should stage 5's soak measure it in the browser at 20 seasons? (Recommended: yes.)
