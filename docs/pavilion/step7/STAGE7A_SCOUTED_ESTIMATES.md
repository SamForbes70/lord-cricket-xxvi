# Plan step 7, stage 7A: scouted estimates

Branch `step7/scouted-estimates`, from `main` at `1e33820`, with `main` at `678189e` merged in (the owner's items 62 to 65, pull request #288) and then `main` at `0fcd3b4` (the on-demand save chunk, pull request #289, items 62 and 66). Inputs: owner items 45, 51, 54 and 58 to 70 in [OWNER_DECISIONS_2026-12-07.md](../../decisions/OWNER_DECISIONS_2026-12-07.md). Summary JSON: [stage7a-scouted-estimates-summary.json](stage7a-scouted-estimates-summary.json).

**Headline.** A three-tier career started from now on (world state V11) gives every club a scouting level each season and a stored range for each of the four summary ratings (batting, bowling, fielding, keeping) of every player outside its own squad. Each range always holds the true value. When it narrows, the new range is drawn at random (seeded, deterministic) inside the old one, so the ranges a user has seen before tell nothing the current one does not (item 64). Computer-run clubs buy their level by the 10% rule and sign free agents on the middle of their own ranges, never on true values (items 54, 58 and 63). The match screen, its delivery inspector and the replay viewer stop showing the true ratings of other clubs' players (item 65): the page gets the club's range text instead. The engine still plays on true ratings. A V10 career can be upgraded at a season opening when the user asks; nothing older changes. With the save chunk (item 62) merged and the replay's "Why?" explainer loaded on demand (item 67), the three-tier worker is within its budget (528,750 raw and 157,725 gzip bytes against 540,000 and 160,000); the new explainer chunk has no budget yet, which goes to the owner (section 6).

## 1. The rules (owner item 63, accepted as proposed)

The constant is now `TIERED_SCOUTING_CONFIG_V1` (`packages/data/src/tiered-scouting.ts`; it was `TIERED_SCOUTING_CONFIG_PROPOSED_V1` in the work-in-progress commit), owner-approved under item 63. Its numbers are unchanged:

| Level | Fee a season | Width with no matches seen | Narrowest width |
| --- | --- | --- | --- |
| Basic | 0k | 20 | 8 |
| Good | 300k | 14 | 6 |
| Elite | 750k | 8 | 4 |

A range's target width narrows by half a point (rounded down) for each match the club has seen the player play in its tier, counting up to 24 matches, and never below the level's floor. A computer-run club buys the dearest level costing at most 10% of its cash at the pre-season (after the season's prize money and its budget top-up). The user's club buys its standing order if its cash covers the fee, otherwise the dearest level it can pay for. A fee is a `SCOUTING_FEE` debit in the cash ledger (entry V2).

## 2. Range placement and what is stored (owner item 64)

Each club's knowledge is persisted in the scouting state of world state V11 (`LC_TIERED_SCOUTING_STATE_V1`, field `clubs[].known`): one entry per player then in the game (every active club player, its own included, and every free agent), in player id order:

`[playerId, matchesSeen, battingLow, battingHigh, bowlingLow, bowlingHigh, fieldingLow, fieldingHigh, keepingLow, keepingHigh]`

Ranges change only at a season rollover (and at career start or migration). For each club, player and rating, `placeScoutedRange` (`packages/simulation/src/tiered-scouting.ts`) takes the previous range, the true value, the target width and one seeded draw:

1. The previous range holds the true value and is no wider than the target: it is kept.
2. The previous range holds the true value and is wider: the new range, exactly the target width, is placed inside the previous range at a low drawn evenly among the lows that keep the true value inside. So every narrower range is inside the one before and the intersection of all past ranges is the current one.
3. Otherwise (no previous range, or a season's development moved the true value outside it): a fresh range of the target width inside 0 to 100, drawn the same way. The owner confirmed this reading under item 69: item 64 applies while the old range still holds the true value; when development moves the true value outside it, the club gets a fresh range around the new value.

The draw is the first 32 bits (four slices, one per rating) of SHA-256 over `["LC_TIERED_SCOUTED_RANGE_DRAW_V1", baseSeed, seasonNumber, teamId, playerId]`. No range is re-derived from positions: the stored ranges are the club's knowledge. The game checks every stored range at each opening: inside 0 to 100, holding the true value, and no wider than the club's level and matches seen allow (`validateTieredScoutingState`); the persistence layer checks the shape and player coverage on load and import.

Size: 478,922 to 522,858 bytes canonical in the soak (528 players a club, 24 clubs), held once in each season opening.

## 3. What the user sees (owner items 61 and 65)

| Screen | Before | Now (world state V11) |
| --- | --- | --- |
| Club and profile screens, scouting screen | Ratings of other clubs' players | The club's range text ("Batting 41 to 61, bowling ..."); own players exact; "Not known to your club" where it holds nothing |
| Match screen, batter choices and style chips | Power, rotation and defence and the playing style of every player | The other eleven's ratings and styles are removed from the worker's replies; the user only chooses from its own side |
| Match screen, delivery inspector ("Why?") | Every player's ratings, the movement after pitch and fatigue, the keeper's keeping | For the other club's batter, bowler or keeper: a "Ratings" row with "Scouted: " and the club's ranges; the movement figure is hidden when the bowler is the other club's (with pitch and fatigue shown it would give the movement back); chances and draws stay |
| Finished match reply | The completed session (every player's skills) | Removed from the reply; the career rebuilds the result from the durable match |
| Replay viewer "Why?" | Inspection worked out in the page from the replayed session | Worked out in the career worker, by an explainer chunk the worker loads on demand the first time "Why?" is opened (item 67); the ratings of every player outside the user's squad are removed in the worker before it reaches the page |

How: every reply of the match worker leaves through `scoutMatchReply` (`apps/web/src/match/scouted-match-view.ts`) for a three-tier launch (`CAREER_LAUNCH_V6_TIERED` with a managed club); `hideInspectionRatings` (`apps/web/src/match/scouted-inspection.ts`) strips an inspection; the replay's session stays in the worker (`WHY` request). The page keeps the range text of the other eleven in `sessionStorage` (`lcxxvi-tiered-scouted-ratings`, range text only) for the inspector. "The rival captain display" was read as the match screen's opposition side (style chips, choices and inspector); the captain's notes and the pre-match briefing carry no ratings and are unchanged. [Inference] The other club's computer captain still reads true ratings inside the match worker; item 65 keeps the engine on true ratings, and the captain is part of the engine's match play.

### Known and deferred under item 65 (later stage, not done here)

Stage 7B ([STAGE7B_CLOSE_LEAKS.md](STAGE7B_CLOSE_LEAKS.md)) closes places 1 to 6, keeps place 8 and takes place 7 to the owner. The list below is kept as written.

True skills of other clubs' players still reach the page's storage and memory in these places:

1. The launch V6 sent from the career worker to the page carries the season roster pack (every player's skills); the page stores it in `sessionStorage` (`lcxxvi-career-match-launch`) and in IndexedDB (the managed match binding), and posts it to the match worker.
2. `RECOVER_MANAGED` replies carry the fixture with its roster pack.
3. The page loads full sessions (with the roster) from IndexedDB in `settleTieredMatches`, `loadMatchFor` and `regenerateManagedResult`.
4. The match save export (`EXPORT_SAVE`) and the diagnostic export hold the session.
5. `sessionStorage` `lcxxvi-career-match-result` caches the result.
6. Before the match worker is bound to the fixture there is a short window where a reply is not yet filtered. [Inference] No rating is sent in it (no view exists before `BOOT`).
7. The delivery inspector's chances are worked out from true ratings. They are not ratings, but [Inference] a patient user could estimate a rating from many balls' chances.
8. The career's own exports (V9 to V12) hold true skills, as every save does.

## 4. Computer decisions that use the estimates

| Decision | Input now | Where |
| --- | --- | --- |
| Scouting level at each pre-season | Cash (10% rule), not ratings | `computerScoutingLevel`, `buyTieredScoutingLevels` |
| Free-agent signings at each rollover (every club, weakest first) | The role rating worked out from the middle of the club's own ranges for the new season (`estimatedRoleRating`), plus the existing keeper and bowler needs; previously the true public role rating | `advanceTieredCareerAtRollover`, `believedRating` |

Unchanged, because they read the club's own players, which it knows exactly (item 61): contract renewals and retention, youth graduation, the eleven each match day, squad floor top-ups (new players generated by role). The free agents' asking wages are set by the market model, not by a club [Inference]. National squad selection is not a club decision and is unchanged.

## 5. Formats

No existing format, version, schema or constant is wider; every earlier schema file is byte-identical. New versions: world state V11 (`LC_PERSISTENT_WORLD_STATE_V11_SCOUTING`, opening; and its match-day save), economy state V3 with cash state V2 and cash ledger entry V2 (`SCOUTING_FEE`; V1 entries kept as they were), scouting state V1, the stored opening V2 and export V12 (`LC_PERSISTENT_WORLD_PORTABLE_V12_WORLD_V11`). New careers start as V11. Import still reads V9, V10 and V11 (unit tests `tiered-persistence` and `tiered-user-match`); V12 imports into V11. A V10 career can be moved to V11 at a season opening only when the user asks ("Add scouting to this career"); there is no way back.

21 JSON schemas added (588 in all, 116 on `@lcxxvi/contracts/tiered`): `ClubCashLedgerEntryV2CoreSchema`, `ClubCashLedgerEntryV2Schema`, `ClubCashStateV2Schema`, `ClubCashTransactionTypeV2Schema`, `ClubScoutingSchema`, `PersistentWorldPortableV12ManifestSchema`, `PersistentWorldStateV11CoreSchema`, `PersistentWorldStateV11MatchDayCoreSchema`, `PersistentWorldStateV11MatchDaySchema`, `PersistentWorldStateV11MatchDayStoredSchema`, `PersistentWorldStateV11Schema`, `ScoutingKnowledgeEntrySchema`, `ScoutingLevelBasisSchema`, `ScoutingLevelRuleSchema`, `ScoutingLevelSchema`, `SquadEconomyStateV3CoreSchema`, `SquadEconomyStateV3Schema`, `TieredScoutingConfigSchema`, `TieredScoutingStateV1CoreSchema`, `TieredScoutingStateV1Schema`, `TieredStoredOpeningV2Schema`. The pinned counts in `tests/unit/contracts.test.ts` (567 to 588) and `tests/unit/scoring-fixtures.test.ts` (95 to 116) say so.

## 6. Results

**Season 1 of a V11 career** (stage 3 part B's world, seed `lcxxvi-step5-stage3b-run-v1`, club `team-17`; `tests/unit/tiered-user-match.test.ts`, which closes the season it already plays with a V11 opening, as stage 5E does for V10): at the season 2 pre-season 22 clubs bought Basic and 2 Good (two `SCOUTING_FEE` entries, 600k). Of the carried-forward ranges, 11,023 narrowed inside the previous range, 28,647 were kept and 1,130 were fresh because development moved the true value outside the old range; all held the true value.

**Soak, 6 seasons** (`scripts/step7/stage7a-scouting-soak.ts --seasons 6`, seed `lcxxvi-step7-stage7a-soak-v1`, club `team-12`, V11 beside its V10 twin, all matches on auto). Every opening's scouting state validated; no balance below 0.

| Opening of season | Levels | Fees this pre-season | Fees to date | Cash V11 (median, max, total) | Cash V10 twin (median, max, total) |
| --- | --- | --- | --- | --- | --- |
| 2 | 22 Basic, 2 Good | 600k | 600k | 0, 3,675, 15,551 | 0, 3,975, 16,151 |
| 3 | 21 Basic, 3 Good | 900k | 1,500k | 975, 4,550, 27,528 | 626, 3,975, 29,128 |
| 4 | 20 Basic, 3 Good, 1 Elite | 1,650k | 3,150k | 1,225, 6,800, 36,731 | 1,325, 7,850, 40,081 |
| 5 | 19 Basic, 3 Good, 2 Elite | 2,400k | 5,550k | 1,601, 8,425, 45,130 | 1,601, 10,225, 50,380 |
| 6 | 17 Basic, 6 Good, 1 Elite | 2,550k | 8,100k | 1,851, 7,050, 53,532 | 1,775, 9,600, 60,695 |
| 7 | 16 Basic, 8 Good | 2,400k | 10,500k | 1,601, 6,963, 60,435 | 2,650, 9,700, 70,586 |

Cash keeps growing in both careers; the V11 total trails the twin by about the fees paid (10,151k behind after 10,500k of fees; the rest is different signings). The minimum is 0 in both (clubs that spend their cash on budget top-ups). The managed club stayed on Basic (its standing order). [Inference] With the 10% rule, a computer club buys Good from 3,000k and Elite from 7,500k of cash, so the richest clubs scout best, as items 58 and 63 intend.

**Import memory (item 37 method, budget 768 MiB).** The season 21 export of the stage 5F file (20 seasons, `lcxxvi-step5-proof-v1`, `team-12`, world state V10) was imported in Node, moved to V11 at its opening with the game's migration, and exported as V12 (69,598,030 bytes, SHA-256 `c4d025391f3245fa33d838d85e5c9978ed6efbc90d0ee1b4f4a3ee84e3ea0686`; not committed). Imported in Chromium with `scripts/step5/tiered-proof-browser-import.ts`:

| File | Peak PSS | After | Import time | Verdict |
| --- | --- | --- | --- | --- |
| V12 (run 1) | 688 MiB | 636 MiB | 78.3 s | PASS |
| V12 (run 2) | 685 MiB | 647 MiB | 68.9 s | PASS |
| V11, the stage 5F file, same build | 583 MiB | 579 MiB | 70.8 s | PASS |

The V12 import peaks about 100 MiB higher than the V11 one, early (about 17 s in) rather than at the end. In Node, the same two imports into the memory store peak at 539 and 530 MiB of heap, so [Inference] the difference is in the browser (the worker's or the IndexedDB process's memory), not in the import code's own objects. It is within budget with 80 MiB to spare. **Deferred under item 68:** the owner accepted this peak for now; it is to be looked at in a later stage, before more data is added to saves.

Re-run on the final code (tree of the merge commit `93f2587`, run on the identical local tree `29f7ef2`; the import now goes through the on-demand save chunk): V12 peak PSS 695 MiB, after 588 MiB, import 62.5 s, PASS against 768 MiB. The peak is 7 to 10 MiB above the two earlier V12 runs and now comes near the end (about 61 s) rather than at 17 s. [Inference] Run-to-run variation of this size was seen before (685 and 688 MiB); 73 MiB remain.

**Bundle sizes** (`npm run build` then `node scripts/bundle-budgets.mjs --measure`; bytes):

| File | Branch before item 67 (`d1ac8b3`) | Item 67, before the merge (`a6fc647`) | Final, `main` at `0fcd3b4` merged (`93f2587`) | Budget |
| --- | --- | --- | --- | --- |
| `tiered-career.worker.js` raw | 574,407 | 552,089 | 528,750 | 540,000 (PASS) |
| `tiered-career.worker.js` gzip | 172,074 | 164,797 | 157,725 | 160,000 (PASS) |
| `tiered-explainer.js` raw (new, item 67) | none | 16,395 | 16,395 | none yet |
| `tiered-explainer.js` gzip | none | 6,055 | 6,054 | none yet |
| `tiered-portable.js` raw / gzip (item 62, from `main`) | none | none | 16,203 / 6,713 | 18,000 / 7,300 (PASS) |
| `offline-manifest.json` raw | 1,677 | 1,721 | 1,764 | 1,900 (PASS) |
| `total:script files` | 9 | 10 | 11 | 11 (PASS) |

How item 67 was done: the delivery inspector moved off the `@lcxxvi/simulation` package entry onto its own entry, `@lcxxvi/simulation/inspector` (the package entry keeps its types), because a module reachable from the package entry stays in the worker's chunk however it is imported. `apps/web/src/tiered/tiered-explainer.ts` is loaded with `import()` from the career runtime (the app layer; `scripts/check-boundaries.mjs` still refuses dynamic imports in packages) and runs inside the career worker, so the ratings are still removed before an answer leaves it. A three-tier career is T20 only, so the explainer uses a new `inspectT20Delivery`, which gives `inspectDelivery`'s answer for a T20 session (unit test) while the one-day engine's replay is passed to the shared code rather than referenced from it; that kept about 7 KB raw and 2.5 KB gzip of one-day replay code out of the worker. Workers build as ES modules (the same Vite setting as pull request #289).

**Proposed budget for the owner** (about 10 per cent above the measurement, as `budgetFor` in `scripts/bundle-budgets.mjs` rounds): `assets/tiered-explainer.js` 19,000 raw and 6,700 gzip. Not written into `docs/BUNDLE_BUDGETS.json`; until it is, `npm run budgets:check` fails only on this chunk's two missing budgets. No other budget or total needs a change. `TieredCareerApp.js` 34,144 raw bytes (budget 35,000).

## 7. Checks

Revisions: `1ae8451` is the code commit; the final head adds this report, the soak script and a type-only change to the new UI spec (re-run at `1da5a31`).

| Check | Command | Revision | Result |
| --- | --- | --- | --- |
| Type check | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | `1ae8451`, final head | PASS (exit 0) |
| Type check with tools and tests | `NODE_OPTIONS=--max-old-space-size=4096 npm run typecheck` | final head | PASS (exit 0); `tests/unit/tiered-economy.test.ts` needed type-only fixes for the economy V3 union |
| Lint | `npm run lint` | `1ae8451` and final head | PASS (exit 0) |
| Schemas | `npm run schemas:check` | `1ae8451` | PASS (588 verified) |
| Pinned schema counts | `npx vitest run tests/unit/contracts.test.ts tests/unit/scoring-fixtures.test.ts` | `1ae8451` | PASS (114 tests) |
| Stage 7A unit test (first version, a season of its own) | `npx vitest run tests/unit/tiered-scouting.test.ts` | `1ae8451` | PASS (16 tests, 193 s); then moved, see the next row and section 7.1 |
| Stage 7A unit tests (final) | `npx vitest run tests/unit/tiered-scouting.test.ts tests/unit/tiered-user-match.test.ts --maxWorkers=2` | final head | PASS (2 files, 32 tests; the pure rules in 6 s, the season checks about 15 s inside `tiered-user-match`) |
| Tiered unit tests | `npx vitest run tests/unit/tiered-*.test.ts --maxWorkers=4` | WIP plus item 64 and 65 code, before the new test | PASS (12 files, 341 tests) |
| Full unit suite | `npx vitest run --maxWorkers=3` | `1ae8451` code (with `main` at `678189e` merged) | PASS (227 files, 2,129 tests, exit 0, 2,434 s) |
| Tiered UI specs, Chromium | `npx playwright test -c playwright.ui.config.ts --project=chromium tests/ui/tiered-career-stage4a.spec.ts tests/ui/tiered-career-stage4b.spec.ts tests/ui/tiered-career-stage4c.spec.ts tests/ui/tiered-career-stage5a-replay.spec.ts tests/ui/tiered-career-stage7a-scouting.spec.ts` | `1ae8451` | PASS (6 tests) |
| Browser import, V12 twice, V11 once | `node --import tsx scripts/step5/tiered-proof-browser-import.ts --export <s21> --season 21 --output <json>` | `1ae8451` | PASS (688, 685, 583 MiB) |
| Stage 7A UI spec after its type-only change | `npx playwright test -c playwright.ui.config.ts --project=chromium tests/ui/tiered-career-stage7a-scouting.spec.ts` | `1da5a31` | PASS (1 test) |
| Soak | `NODE_OPTIONS=--max-old-space-size=6144 node --import tsx scripts/step7/stage7a-scouting-soak.ts --seasons 6` | `1ae8451` code | PASS (exit 0) |
| Bundle budgets | `npm run budgets:check` (no `--update`) | `1ae8451` | FAIL, expected: `tiered-career.worker.js` (above) until `step7/save-chunk` merges |

**Final checks (item 67 and the merge of `main` at `0fcd3b4`).** The final code revision is the merge commit `93f2587` (tree `8b9c8d97`). The long runs were made on a local, unpushed trial merge of the same two parents, `29f7ef2`, whose tree is identical (`git rev-parse 29f7ef2^{tree} 93f2587^{tree}` both `8b9c8d9755d42bb77375b05944be9671dfcf9f3f`), while waiting for pull request #289; the short checks were re-run on `93f2587` itself. Environment: Linux container, 4 CPUs, 17 GB, Node 22, Chromium 141.

| Check | Command | Revision | Result |
| --- | --- | --- | --- |
| Type check | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | `93f2587` | PASS (exit 0) |
| Type check with tools and tests | `NODE_OPTIONS=--max-old-space-size=4096 npm run typecheck` | `93f2587` | PASS (exit 0) |
| Lint and package boundaries | `npm run lint` | `93f2587` | PASS (exit 0; no dynamic import in a package) |
| Schemas | `npm run schemas:check` | `93f2587` | PASS (588 verified) |
| Build | `npm run build` | `93f2587` | PASS (exit 0) |
| Bundle budgets | `npm run budgets:check` (no `--update`) | `93f2587` | FAIL only on `assets/tiered-explainer.js raw` and `gzip` having no budget (proposed above); the worker and every other budget and total PASS |
| Stage 7A and inspector unit tests | `npx vitest run tests/unit/tiered-scouting.test.ts tests/unit/tiered-user-match.test.ts tests/unit/delivery-inspector.test.ts --maxWorkers=2` | `93f2587` | PASS (3 files, 48 tests) |
| Full unit suite | `npx vitest run --maxWorkers=2` | `29f7ef2` (same tree) | PASS (227 files, 2,130 tests, exit 0, 2,027 s) |
| Tiered UI specs, Chromium, including "Why?" on the match screen and twice in the replay | `npx playwright test -c playwright.ui.config.ts --project=chromium tests/ui/tiered-career-stage4a.spec.ts tests/ui/tiered-career-stage4b.spec.ts tests/ui/tiered-career-stage4c.spec.ts tests/ui/tiered-career-stage5a-replay.spec.ts tests/ui/tiered-career-stage7a-scouting.spec.ts` | `29f7ef2` (same tree) | PASS (6 tests, 4.6 min) |
| Browser import, season 21 V12 export | `node --import tsx scripts/step5/tiered-proof-browser-import.ts --export <s21-v12> --season 21 --output <json>` | `29f7ef2` (same tree) | PASS (peak PSS 695 MiB of 768) |
| Soak | not re-run; item 67 and the merge change no rules or formats | | NOT RUN |

### 7.1 CI and the pass07a unit time limit

The full workflow on `1da5a31` (`gh workflow run verify.yml --ref step7/scouted-estimates`, run 49119473400) failed `pass07a`: its unit gate (`npm test -- --maxWorkers=2`, timeout 2,400 s in `scripts/verify.mjs`) was stopped at 2,400 s (`spawnSync npm ETIMEDOUT`); the other 15 gates passed. `main` at `678189e` took 2,375 s for the same gate (run 49112701065; earlier `main` runs took 1,511 to 1,833 s), so it had 25 s to spare, and the first version of the stage 7A test played a season of its own (193 s). The timeout was not raised. The season checks now reuse the season `tests/unit/tiered-user-match.test.ts` already plays (about 15 s of added work, about 8 s at two workers [Inference]), and `tests/unit/tiered-scouting.test.ts` keeps only the pure rules (6 s). [Inference] On a runner as slow as the one `main` last ran on, the gate is still within a few seconds of its limit, with or without this stage; see owner question 4.

**CI on `946e409`** (run 49125939650, `gh workflow run verify.yml --ref step7/scouted-estimates`): attempt 1: `pass07a` passed all 16 gates (unit gate 1,574 s) and failed only the bundle budget step (the worker, as above, expected); Windows Chromium and Firefox passed; Windows core's unit gate was stopped at its 2,700 s limit (`main` takes about 2,100 s there; the same job took 1,660 s on `1da5a31`, which had the heavier test). Attempt 2 (failed jobs re-run): Windows core PASS (unit 1,642 s), `pass07a` again 16 of 16 gates (unit 2,353 s) and the bundle budget step FAIL. [Inference] Runner speed, not this stage, decides whether the two unit gates fit their limits. On `1da5a31` Windows Chromium failed once in `tests/ui/delegation.spec.ts` (eight-team recovery; "Confirm XIs and start" not found); it passed on `946e409` and locally (`npx playwright test -c playwright.ui.config.ts --project=chromium tests/ui/delegation.spec.ts`, PASS).

The full unit suite at two workers on the final test layout: `npx vitest run --maxWorkers=2` at `946e409`, PASS (227 files, 2,129 tests, 2,170 s in this container).

What the tests cover: determinism and even placement of ranges; every range holds the true value; nesting and "intersection of every past range is the current one" over ten seasons of levels; two clubs hold different ranges; own squad exact; refusal of a range that misses the true value or is too wide; the V10 to V11 migration; the computer level and the 10% rule; the user's level; `SCOUTING_FEE` entries (V2) and each club's level from its cash; knowledge carried forward after a season; export V12 and import byte-stable, V11 export refusing a V11 career; no true rating of another club's player in the match worker's replies or the replay inspector (unit, on a kept match) and, in Chromium, none in the page's text or attributes, the inspector showing scouted ranges, and none in any worker message (batter choices, styles, inspections, completed session).

## 8. Owner questions

The four questions of the first round were answered on 13 December (items 67 to 70 in [OWNER_DECISIONS_2026-12-07.md](../../decisions/OWNER_DECISIONS_2026-12-07.md)): 1, the explainer loads on demand (item 67, done here); 2, the V12 import peak is accepted for now and deferred (item 68); 3, a fresh range when development moves the true value outside the old one is confirmed (item 69); 4, the long unit gates are to be split (item 70, another branch; no workflow or gate script is changed here).

1. **Budget for the new explainer chunk (item 67).** `assets/tiered-explainer.js` measures 16,395 raw and 6,054 gzip bytes. Proposed: 19,000 raw and 6,700 gzip, about 10 per cent above the measurement. Approve?
