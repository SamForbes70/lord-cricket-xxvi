# Plan step 8, stage 8A: morale, captains and team-mates

**Headline.** A three-tier career started from now on (world state V15) gives every player a morale from 0 to 100. It moves with results, selection, international caps, contracts, pay, a move, promotion, relegation and titles, and with one stored captain and up to two friends and one rival a player. Morale changes only two things: a computer or suggested eleven leans a little towards happy players (never the batting order, never a rating to the engine), and every club's renewals now carry a refusal chance from 2% to 35% that falls as morale rises. The managed club's own players show their exact morale, band and main reason on Squad, the player page and Renewals; nothing about another club's morale reaches the page beyond the band of a friend who plays there. A world state V14 career plays exactly as before unless the user adds morale at a season opening, which replays last season from its saved record. The worker, the career page, the renewal screen, the export chunk and the precache count need a small raise of their budgets, and the new morale chunk needs a budget, in their own commit for the owner (section 6). This covers the three-tier career only (item 127). The rules are owner items 119 to 137 (`docs/decisions/OWNER_DECISIONS_2026-12-07.md` on `decisions/stage8a-rules`, draft PR #308) with the designs `STAGE8A_MORALE_DESIGN.md` and `STAGE8A_ADDENDUM_R3_U2.md`.

## 1. The rules as built (owner items 128 to 137)

All in `packages/simulation/src/tiered-morale.ts`, as rules `LC_TIERED_MORALE_RULES_V1` (the order of the steps is part of the rules and is written at the top of the file).

- **Scale (item 128).** 0 to 100, every player starts at 50. Each club match adds its driver points, then drift `trunc((m - 50) / 16)` towards 50. At each off-season `m = 50 + trunc((m - 50) * 3 / 4)`. Every change is clamped to 0 to 100.
- **Drivers (item 129).** Club result +1 or -1 a match for every squad player (no result: 0); a regular dropped -3; a squad player picked +2; not picked -1 from age 23, 0 at 22 or younger (unavailable players: 0); +1 per international played, with no drift; contract year -2 at the opening of the season the contract ends; renewed +4; underpaid -3 at the opening (wage below 75% of `estimatePlayerMarketWageK`); joining a new club resets to `50 + trunc((m - 50) / 2) + 3`; promoted +8, relegated -8; tier 1 champion +6, tier 2 or 3 champion +2 on top of promotion.
- **Captains (item 130).** One stored captain per club. The computer keeps its captain while he is a regular, otherwise picks the longest-tenure regular, then the highest seven-skill total, then the lowest player id. The user names the managed club's captain at a season opening (Squad screen). Made captain +5, stripped -6 (only while still at the club). There is no +5 for the first naming in a new career or at the upgrade. Design C2: the club captain captains the eleven when picked, otherwise the keeper does; a unit test plays the same elevens with another captain and gets the same deliveries.
- **Bonds, variant B2 (item 131).** At most 2 friends and 1 rival a player. Bonds form at openings, after standings and captains, in player id order. Each draw is the first 8 hex digits of SHA-256 over `["LC_TIERED_BOND_V1", baseSeed, season, kind, idA, idB]`, modulo 100. Friends: 4%, +4 for the same nation (nation pack, then `nationalityLedger`), +4 for ages within 3 years; both need tenure 2 or more and fewer than 2 friends. Rivals: 30%; a squad player aged 23 or more with no rival names the weakest regular of his role at the club (seven skills) who has no rival. Effects only at openings and rollovers: +2 per friend played with in 7 or more of the 14 tier matches (at most +4); ±2 for winning or losing a place by 4 or more matches against a rival (rollover, before the refusal draw); -3 per friend who left (at most -6) and +1 for a rival who left (rollover step 4); +3 when reunited (opening). A friendship ends after 2 seasons apart or a retirement; a rivalry ends when the two are apart or both are regulars. Bonds never choose elevens, captains or renewals. The caps are checked at every opening (`tieredBondCapsHold`) and on every load (`MORALE_BOND_CAPS`); a unit test runs 12 seasons on 4 seeds and every soak season checks them (section 7).
- **No flips (item 132).** A rivalry never becomes a friendship and a friendship never sours.
- **Refusals, curve P2 (item 133).** For every club: from 50 up `max(2, 10 - trunc((m - 50) * 8 / 35))`, below 50 `min(35, 10 + trunc((50 - m) * 25 / 35))` percent, drawn as `LC_TIERED_RENEWAL_REFUSAL_V2` from the morale after rollover step (1). A computer club's refuser goes into the auction; the club does not re-plan. Renewal record V2 records each entry's morale and percent.
- **Selection (item 134).** `e = trunc((m - 50) / 20)`, clamped to -2 to 2: batting score +4e and bowling score +3e in every club's eleven, including the managed club's suggested eleven. The batting order and the engine's ratings are untouched. Policy `LC_SEASON_XI_MORALE_V3` (the user's own match: `LC_TIER_USER_XI_V2`); national squads keep V2. A computer club reads only its own players' morale.
- **Upgrade (item 135).** Section 3.
- **What the page shows (items 136 and 137).** Section 4.
- **Hooks for 8B and 8C (item 120).** A per-player driver scale in tenths (`TieredMoraleHooks.scaleTenths`, 10 as written) and extra events `[playerId, points, reason]` on a match day and at the season end. Not used by rules V1.

## 2. Versions (nothing existing is widened)

| New version | Why |
| --- | --- |
| Morale state V1 (`LC_TIERED_MORALE_STATE_V1`, core and sealed) | Per live player `[id, morale, tenure, reason, points, otherPlayerId]`, one captain per club `[team, captain, previous]`, bonds `[a, b, kind, since, apart]`, sealed with its own hash |
| Renewal record V2 (`LC_TIERED_RENEWAL_RECORD_V2`, core and sealed) and refusal draw V2 (`LC_TIERED_RENEWAL_REFUSAL_V2`) | Each entry also carries the player's morale and refusal percent |
| World state V15 (`LC_PERSISTENT_WORLD_STATE_V15_MORALE`, opening, and its match-day save: core, stored, in memory) | V14 plus `morale`; `lastRenewals` may be record V1 or V2 |
| Stored opening V6 (`LC_TIERED_STORED_OPENING_V6`) | The opening row of a V15 save |
| Export V16 (`LC_PERSISTENT_WORLD_PORTABLE_V16_WORLD_V15`) | Carries a V15 save |
| Selection policies `LC_SEASON_XI_MORALE_V3`, `LC_TIER_USER_XI_V2` | Inside the hashed match completions of a V15 season; no schema change |
| Rules `LC_TIERED_MORALE_RULES_V1`, bond draw `LC_TIERED_BOND_V1` | Named in the code and this report |

17 new JSON schemas (650 in all; the pins in `tests/unit/contracts.test.ts` and `tests/unit/scoring-fixtures.test.ts` are updated with their comments). Every earlier schema file is byte-identical. On every load and import of a V15 save the morale state is checked against the save: its hash (`MORALE_HASH_MISMATCH`); its season (`MORALE_SEASON`); its players equal to the sorted live players (`MORALE_PLAYERS`); one captain per club in team order, each in his club's squad (`MORALE_CAPTAINS`); bonds between live players, in order (`MORALE_BOND`); and the caps (`MORALE_BOND_CAPS`). A renewal record V2 is accepted only in a V15 save, and each entry's percent must match the curve for its morale. Earlier versions load and validate as before. A V14 career's rollover is pinned bit for bit in the unit test (auction set-up `e8e8ceb5...`, economy with lifecycle `5313d655...`, record `d9edd787...`), and the season pins in `tests/unit/tiered-season-run.test.ts` and `tests/unit/tiered-callup-joint.test.ts` are unchanged.

## 3. The upgrade (item 135)

A V14 career at a season opening shows on Home: "Add morale, captains and team-mates. Your players' morale is worked out from last season's results, selections, contracts and promotions. Two things were not saved and count as neutral: international call-up squads and pay at the start of last season. Captains and friendships start this season. This cannot be undone." with the button "Add morale".

`migrateTieredWorldStateV14ToV15` replays the last completed season from its saved record, the economy ledger and the season's roster pack (found through a kept tier archive), then applies this opening's steps. The two fallbacks: a player of a nation in an international window (first to last international date of that window) who was not picked gets no playing-time points for the club matches in it, and underpaid is skipped for the replayed season. Captains and bonds start at the upgrade opening, with no +5. A season-1 career has no season to replay and gets the same state as a new V15 career. The upgrade refuses with a reason (`MORALE_UPGRADE_NEEDS_LAST_SEASON`, `MORALE_UPGRADE_RECORD`, `MORALE_UPGRADE_PACK`, `MORALE_UPGRADE_PACK_NOT_THE_SEASONS`, `MIGRATION_NOT_AT_SEASON_OPENING`); the page then says "Morale cannot be added to this career: last season's saved results or squads could not be read. The career is unchanged and can be played as before." The upgrade is the same every time and never changes the V14 state (unit test, and the import script below checks both on the season-21 export).

## 4. What the user sees (items 136 and 137)

- **Squad.** Under the squad table, a lazily loaded chunk (`TieredMorale.js`): "Captain: NAME. He captains the side when he plays; otherwise the wicketkeeper does." and a table of the club's players (columns Player, Morale, Mood, Main reason) with the exact morale, its band (0 to 19 Very unhappy, 20 to 39 Unhappy, 40 to 59 Settled, 60 to 79 Happy, 80 to 100 Delighted) and the main reason with its points (for example "The club is winning (+4)"); at a season opening a Captain column has a "Make captain" button per player.
- **Player page.** For the club's own player: "MORALE, BAND[, club captain]. REASON." and his friends and rival. A friend at another club shows only his name, club and morale band, never the number.
- **Renewals.** Two columns: "Morale" ("62, Happy. Signed a new contract (+4)") and "Chance he refuses" ("6%"). The draw itself stays hidden until the user confirms.
- **Hidden information.** The worker's views carry no morale, bond or captain reasoning of another club's players; the browser test checks every worker reply for it, and a unit test checks the views. Computer clubs never read another club's morale (unit test on selection).

## 5. Import memory (items 44, 68 and 83; the 768 MiB budget is not raised)

`scripts/step8/stage8a-upgrade-export.ts` (new) imports the stage 6 run A season 21 export as world state V14 (`s21-v15-of-v14.lcxxvi`, export V15, 64,273,804 bytes), upgrades it at the season-21 opening by replaying season 20, checks the upgrade is the same twice and leaves the V14 state unchanged, and writes export V16 (`LC_PERSISTENT_WORLD_PORTABLE_V16_WORLD_V15`, 64,278,649 bytes, sha256 `7dd9f669...`), which it re-imports to the same state. In Node: import 134 s, upgrade 4.0 s, re-import 131 s (while the soaks ran).

`node --import tsx scripts/step5/tiered-proof-browser-import.ts --export s21-v16-of-v15.lcxxvi --season 21 --port 4296`, Chromium 141, on this branch's build: **PASS, peak PSS 596 MiB** of the 768 MiB budget (peak RSS 819 MiB; before 359 MiB, after 543 MiB; import 104 s; page JS heap at most 17 MiB; no page errors; status "Season 21 (2047), tier 2"). One run, with the soaks loading the machine. Stage 7F's 15 runs of the V13 to V15 files on the same machine peaked at 610 to 658 MiB.

## 6. Bundle budgets (owner item 92): a measured raise for the owner

`npm run build`, then `node scripts/bundle-budgets.mjs --measure`, on `main` at `ea6402d` (built in a separate worktree in this container) and on this branch; `npm run budgets:check` against the budget file on `main`:

| Metric | `main` `ea6402d` | Branch | Budget on `main` | Proposed (budget commit) |
| --- | --- | --- | --- | --- |
| tiered-career.worker.js raw | 560,779 | 589,242 | 560,800 | 589,300 |
| tiered-career.worker.js gzip | 167,371 | 177,214 | 167,400 | 177,300 |
| TieredCareerApp.js raw | 37,626 | 38,324 | 37,700 | 38,400 |
| TieredCareerApp.js gzip | 9,457 | 9,634 | 9,500 | 9,700 |
| TieredRenewals.js raw | 5,544 | 6,091 | 5,600 | 6,100 |
| TieredRenewals.js gzip | 2,038 | 2,159 | 2,100 | 2,200 |
| TieredMorale.js raw (new) | none | 2,939 | none | 3,000 |
| TieredMorale.js gzip (new) | none | 1,091 | none | 1,150 |
| tiered-portable.js raw | 17,795 | 17,943 | 18,000 | unchanged |
| tiered-portable.js gzip | 7,354 | 7,412 | 7,400 | 7,500 |
| offline-manifest.json raw | 1,893 | 1,933 | 1,900 | 2,000 |
| total:script files | 14 | 15 | 14 | 15 |
| total:precache files | 38 | 39 | 38 | 39 |
| total:script raw | 2,188,010 | 2,192,377 | 2,250,000 | unchanged |
| total:script gzip | 572,010 | 573,473 | 580,000 | unchanged |

Without the raise `budgets:check` fails on 12 metrics (exit 1). The worker grows by the morale rules (drivers, captains, bonds, the replay for the upgrade), the V15 load, validation and save paths, and the renewal record V2; it is 5.1% raw and 5.9% gzip, the largest single growth, because morale runs inside every season and rollover and cannot be split into an on-demand chunk without splitting the season loop. The page grows by the lazy imports and the Home offer; the morale screens are their own chunk (`TieredMorale.js`, loaded only for a V15 career or the offer); the renewal screen by its two columns; the export chunk by its V16 row. The budget commit touches only `docs/BUNDLE_BUDGETS.json` (the smallest round raise that passes, and the new chunk's baseline); it is an owner question and can be dropped. With it `budgets:check` passes (section 8).

## 7. Soak: 20 seasons on two seeds against `main`

`scripts/step8/stage8a-morale-soak.ts` (new) plays a career in Node for 20 seasons with `team-12` managed and every renewal and auction decision left to the computer's rule, closing each season twice and comparing the two openings (every season was identical). The same script ran on this branch as world state V15 and on `main` at `ea6402d` as world state V14 (`--version 14`), seeds `lcxxvi-stage8a-soak-a` and `lcxxvi-stage8a-soak-b`, four runs in parallel on 4 cores (about 170 to 185 s of play a season):

| 20 seasons | `main` V14, seed A | Branch V15, seed A | `main` V14, seed B | Branch V15, seed B |
| --- | --- | --- | --- | --- |
| Renewal refusals, all clubs (a season, mean and most) | 0.5, 2 | 15.7, 29 | 0.5, 3 | 14.6, 22 |
| of which the managed club (20 seasons) | 9 | 11 | 10 | 10 |
| Renewed (a season, mean) | 131.4 | 116.0 | 132.2 | 119.5 |
| Auction lots (a season, mean, least and most) | 106.1, 82, 129 | 122.6, 89, 146 | 106.0, 81, 131 | 119.7, 95, 147 |
| Lots sold (a season, mean) | 68.8 | 85.2 | 68.3 | 80.2 |
| Squad sizes at the openings (least and most) | 18, 20 | 18, 21 | 18, 20 | 18, 21 |
| Clubs below the squad floor | 0 | 0 | 0 | 0 |
| Item 84: repeat champions (tier 1, of 19 chances) | 6 | 9 | 9 | 14 |
| Distinct tier 1 champions; most titles by one club; longest run | 10; 7; 4 | 5; 10; 5 | 6; 7; 6 | 5; 13; 13 |
| Morale at season ends: mean range; lowest and highest player | | 47.3 to 50.6; 4 and 90 | | 47.2 to 51.2; 11 and 93 |
| Bands at season 20 (Very unhappy to Delighted) | | 0, 51, 384, 87, 2 | | 0, 40, 393, 93, 0 |
| Bonds at season 20 (friends, rivals); caps held every season | | 245, 52; yes | | 281, 53; yes |
| Captain changes (a season, mean, 24 clubs) | | 7.2 | | 6.8 |

Opening medians stayed at 49 to 51 in every season: morale does not drift up or down over 20 seasons. Refusals at the computer clubs (none on `main`, where only the managed club could refuse) add about 15 lots a season to the auction, and the computer clubs buy about 15 more players there; no squad fell below 18 or rose above 21.

**Item 84.** On both seeds the champions were more concentrated with morale: repeat champions 6 to 9 and 9 to 14, distinct champions 10 to 5 and 6 to 5, and one club won 10 and 13 of 20 titles (13 in a row on seed B) against at most 7 on `main`. A winning club's players gain morale (+1 a win, +6 for the title), which earns them selection points and lowers their refusal chance, so the club keeps its best players. The design's simplified trial, quoted in the decisions file under the stage 8A answers, saw the same direction. Owner question 2.

**Upgrade soak.** On this branch, seed A run as world state V14 (`--version 14 --upgrade-at 3 --seasons 5`): seasons 1 and 2 gave openings byte-identical to `main`'s V14 run on the same seed (`468ec5dd...`, `602cfd1c...`), so a V14 career on this branch plays as on `main`. At season 3's opening the upgrade replayed season 2 in 1.9 s, gave the same state twice (`4cbdd715...`) and was refused without last season's record. Seasons 3 to 5 then played as V15: 27, 26 and 16 refusals, squads 18 to 20, caps held.

## 8. Checks

Code at `ef0b0dd`; the budget raise at `08404e0`. The worktree's `node_modules` was a local folder of links to the main checkout's, with `@lcxxvi/*` linked to this branch's packages; it was removed before each commit and is not committed.

| Check | Command | Revision | Result |
| --- | --- | --- | --- |
| Type check (build) | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | `08404e0` | PASS (exit 0) |
| Type check with tools and tests | `npm run typecheck` | `08404e0` | PASS (exit 0) |
| Lint and package boundaries | `npm run lint` | `08404e0` | PASS (exit 0) |
| Schemas | `npm run schemas:check` | `08404e0` | PASS (exit 0, 650 files) |
| Build | `npm run build` | `08404e0` | PASS (exit 0) |
| Bundle budgets, without the raise | `npm run budgets:check` with the budget file of `ef0b0dd` | `08404e0` build (code as `ef0b0dd`) | FAIL (exit 1, 12 metrics, section 6) |
| Bundle budgets, with the proposed raise | `npm run budgets:check` | `08404e0` | PASS (exit 0, 89 metrics) |
| Determinism vectors | `npm run vectors:check` | `08404e0` | PASS (exit 0, 24 random-address and 8 state-hash vectors) |
| Probability tables | `npm run probability:check` | `08404e0` | PASS (exit 0, model `d47d5cac...`) |
| Engine fixtures | `npm run fixtures:engine` | `08404e0` | PASS (exit 0) |
| New and earlier tiered unit tests, with the schema pins and the season pins | `npx vitest run tests/unit/tiered-*.test.ts tests/unit/contracts.test.ts tests/unit/scoring-fixtures.test.ts` | `08404e0` | PASS (exit 0, 20 files, 556 tests, 375 s) |
| Full unit suite | `npm test` | | NOT RUN locally (left to the verify workflow) |
| Browser, Chromium | `npx playwright test --config playwright.ui.config.ts tests/ui/tiered-career-stage8a-morale.spec.ts tests/ui/tiered-career-stage7f-renewals.spec.ts tests/ui/tiered-career-stage7e-dropout.spec.ts tests/ui/tiered-career-stage7d-targets.spec.ts tests/ui/tiered-career-step6-auction.spec.ts --project chromium` | working tree identical to `ef0b0dd` | PASS (exit 0, 7 tests, 19.6 min) |
| Browser, Firefox | the same with `--project firefox` | working tree identical to `ef0b0dd` | PASS (exit 0, 7 tests, 18.3 min) |
| Other browser specs | `npm run test:ui` | | NOT RUN locally (left to the verify workflow) |
| Import memory | section 5 | working tree before the targets fix below (worker only) | PASS (exit 0, peak 596 MiB of 768) |
| Soak, 20 seasons, two seeds, against `main` | section 7 | working tree identical to `ef0b0dd` but the targets fix; `main` `ea6402d` | done; every season closed twice the same |
| Upgrade soak | section 7 | as above | done; V14 seasons identical to `main` |

A first browser run found three things, all fixed in `ef0b0dd` and then passed above. The page refused to buy scouting targets in a V15 career (the stage 7D spec): the runtime's version check named V13 and V14 only, and now names V15 as well. The stage 7E spec met an auction lot below its threshold that the squad needs, which the drop-out rule never drops automatically (item 102); the auction pool of a V15 career differs because computer clubs now refuse, so the spec drops such a lot by hand. The stage 7F spec found a renewal row by its text, which now also matched a team-mate's reason line; it now finds the row by its row header (owner question 7).

`tests/unit/tiered-morale.test.ts` (23 tests, about 12 s) covers: the bands and the P2 curve at every morale; the V2 draw over 20,000 draws at 2, 10, 24 and 35%; the selection points; the bond draw; each club-match driver (win, drop, picked, not picked at 23 and at 22, unavailable, no result); drift and the clamps; internationals; the season end (promotion, relegation, titles); the rollover (renewed, off-season); the opening (new club, contract year, underpaid); captains (no +5 at first, +5 and -6 on a change, naming changes only the captain, a non-squad player refused); the bond caps over 12 seasons on 4 seeds; friends played with and the rival gap; selection V3 equal to V2 at 50 and reading only the club's own morale; C2 (the same elevens with another captain give the same deliveries); the V14 rollover pin; the upgrade (season 1 equal to a new V15 career, the same twice, V14 unchanged, its refusals); the replay's international-window fallback; the views (no other club's morale, a friend elsewhere by band only); and a V15 save validated, a changed morale refused, a captain named, committed, loaded, exported as V16 and imported byte-stable. It has no entry in `scripts/ci-unit-weights.json`, so it counts at the default weight; that file is unchanged.

## 9. Owner questions

1. **The budget raise (item 92).** A. Approve the budget commit as measured (Recommended: the growth is the morale rules, the new versions and their checks, all of which the owner's rules need). B. Approve a rounder raise (worker 592,000 and 178,000; page 38,500 and 9,800; renewal screen 6,300 and 2,300; morale chunk 3,300 and 1,250) to leave room for 8B. C. Decline; the stage then moves code out of the worker first (for example the V10 to V14 upgrade paths into an on-demand chunk).
2. **Repeat champions (item 84).** Section 7: on both seeds the titles were more concentrated with morale (repeat champions 6 to 9 and 9 to 14; one club took 10 and 13 of 20 titles against at most 7 on `main`). Winning clubs' players gain morale, win selection points and refuse less, so morale helps a strong club stay strong. Two seeds point the same way but are still only two. A. Accept for 8A and measure repeat champions on more seeds before 8B, with any damping as rules V2 (Recommended: the rules are as the owner set them, and item 84 asks for more seeds first). B. Ask for a 10-seed soak before merging. C. Damp the loop now, for example no selection points above morale 60 or no refusal fall above 60 (rules V2, a new policy id).
3. **Refusals at computer clubs (item 133, "for every club").** A V15 rollover now refuses at every club: about 15 a season across the 24 clubs, against 0.5 (the managed club only, at a flat 10%) on `main`, so the auction pool grows by about 15 lots a season and the computer clubs sign more players at auction. Squads stayed within 18 to 21 and no club fell below its floor. A. Keep as built (Recommended: item 133 as written). B. Halve the computer clubs' chance (rules V2).
4. **The new-club reason can show a fall.** Joining a club sets morale to `50 + trunc((m - 50) / 2) + 3`, so a happy player who moves goes down (from 80 to 68) and his reason reads "Settling in at a new club (-12)". A. Keep showing the actual change (Recommended: the number matches the morale shown). B. Show the reason without points for this one driver.
5. **Reasons carried into a new season.** The reason shown is the driver with the largest total, and an opening's reasons add up last season's end, the rollover and the opening, so at an opening a player can still show "Won the title (+6)" until a bigger change in the new season. A. Keep (Recommended: it tells the user why the player is where he is). B. Reset every reason to "Nothing much on his mind" at the off-season.
6. **The refusal curve is written twice.** The simulation draws with it, and the persistence package checks each renewal record V2 entry against its own copy (`refusalPercentOf`), because the package boundaries do not let persistence import the simulation. Every V15 save the simulation writes is loaded through the check in the unit and browser tests, so a drift would fail them. A. Keep (Recommended). B. Move the curve into `@lcxxvi/contracts` so both import one copy (a small follow-up with no format change).
7. **Two older browser specs changed for V15 data.** A new career is now V15, so the stage 7E spec can meet an auction lot below its threshold that the squad needs (never dropped automatically, item 102) before one rated 55 or more; the spec now drops such a lot by hand. The stage 7F spec found a player's row by its text, which now also matches a team-mate's reason ("Played alongside his friend NAME"); it now finds the row by its row header. Nothing the specs check was removed. A. Accept (Recommended). B. Pin those specs to a V14 career instead.
