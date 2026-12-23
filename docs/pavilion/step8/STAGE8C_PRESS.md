# Plan step 8, stage 8C: press conferences

**Headline.** A three-tier career started from now on (world state V18) holds a press conference after each of the managed club's 14 tier matches a season. The press asks one or two questions: the result first (none after a no result or a tie), then one topic drawn with equal weights from those whose conditions hold; in round 1 the second question is always the season target. Each question has three answers, and an answer moves morale a little through 8A's morale book, scaled by 8B's traits where the design says so, within season caps of 6 points a player and 3 points for the squad group (broken promises and missed targets are uncapped). Every computer club holds the same conferences and answers by the public-information rule `LC_TIERED_PRESS_OFFICER_V1` in `packages/ai`; their answers are replayed, not saved. The managed club's answers are saved in a press record in the match-day save only. Nothing reaches the match engine, a rating, a selection term or a wage, and there is no media or board reputation. The rules are owner items 172, 173 and 177 to 181 (`docs/decisions/OWNER_DECISIONS_2026-12-07.md`) with the design `STAGE8C_PRESS_DESIGN.md`. This covers the three-tier career only.

## 1. The rules as built

All numbers sit in one table, `TIERED_PRESS_RULES_V1` in `packages/simulation/src/tiered-press.ts`, as rules `LC_TIERED_MORALE_RULES_V3`. A morale state V1 or V2 (a V15, V16 or V17 career) runs its rules exactly as before.

- **When (item 172).** After the day's club matches, the promise of the previous conference is judged, then every club with a tier match that day holds its conference, in team id order. International days have none.
- **Topics (design 3.1; items 177 to 179).** Slot 1: WIN or LOSS. Slot 2: TARGET in round 1 (the tier's usual aim: the title in tier 1, promotion below); otherwise one of TARGET (run-in, after rounds 9 to 13, the nearest target line within 4 points, the higher aim on a tie), CAPTAIN (2 or more tier losses in a row), SLUMP (not after round 14), FORM, STAR and MISFIRE, drawn with equal weights. A no result asks slot 2 only, and no conference when none is eligible.
- **Answers and events (design 3.2).** As written in the design, before scales and caps: praised +3, criticised -3, backed +2, a broken promise -4, a chance for the players left out +1, a rival praised -1, modest aims -2 for Ambitious and +1 for Content players, the side praised +1, the side criticised -1, a target set +1, the captain doubted -1, a target missed -2.
- **Scales (design 3.3).** Ambition scales praise and a missed target, temperament criticism and a broken promise, loyalty backing (5, 10 and 15 tenths, `trunc`). Private players take no squad-group event.
- **The promise (item 180).** SLUMP answered A promises the player a place in the club's next tier match. The promise is kept when the player is in that eleven, excused when the player is unavailable that day, and broken otherwise (-4 before the temperament scale). The computer's eleven is unchanged for a promised match; the selection room shows "A place was promised to NAME in the press."
- **Targets (item 181).** The latest target answered A counts; at the season's end, a club that misses it gives each squad player -2 (by ambition), once.
- **Draws (design 5).** `LC_TIERED_PRESS_V1`: the first 8 hex digits of SHA-256 over `[version, baseSeed, season, fixtureId, teamId, slot, kind]` for the topic, the wording and the computer rule's answer number 0 to 99.
- **The computer rule (design 6).** Reads only `TieredPressPublicViewV1`: topic, round, tier, the club's place, its last results, the match result, whether it is inside the named target's places and the draw. It never answers SLUMP with A. The managed club's assistant uses the same rule.

### 1.1 Readings the design left open

These follow the design's words; none adds a rule. Each is a place an owner may want a different reading. [Inference] for each.

- **A tie** counts as no result ("N") for the press: no result question.
- **CAPTAIN answered B** gives each other Natural leader of the squad a +1 chance whatever the captain's own leadership; the squad-wide -1 needs a Natural leader captain, as written.
- **Run-in distance** is the points between the club and the first club on the other side of the target line.
- **SLUMP's availability** reads the call-ups of windows already named before the match day.
- **Where the topic check runs.** The persistence package cannot import the simulation, so a load checks the record's hash, season and order (one conference for each played managed fixture with a question, the latest may be open, none for an unplayed fixture); the topic and subject check (`LC_TIERED_PRESS_TOPIC`) runs when the season is replayed: the next match day, the close, and every view of the save. A changed topic therefore loads but cannot be played on or shown.
- **The press record of a career without a managed club** is null (the schema allows null for that case only).
- **The late answer and the revision.** A conference answered by PRESS adds one to the save's revision; left to the next ADVANCE it does not. The next opening's revision follows the finished save's, so the two openings differ in the revision and the hash over it and in nothing else (the soak compares the rest).
- **The 12 reason lines** live with the other morale lines in the worker-side `tiered-morale-view.ts`, not in `TieredMorale.js`, so the measured lazy chunk is unchanged.

## 2. Versions (nothing existing is widened)

| New version | Why |
| --- | --- |
| Morale state V3 (`LC_TIERED_MORALE_STATE_V3`, core and sealed), rules `LC_TIERED_MORALE_RULES_V3`, reason codes V3 (38) | V2's fields with reason codes V3 (V2's 26 and 12 press codes) |
| Press record V1 (`LC_TIERED_PRESS_RECORD_V1`, core and sealed) | The season's managed conferences: `[fixtureId, [[topic, subject or null, answer 0 to 2, source 0 user or 1 assistant], ...]]`, at most 14, hash-sealed |
| World state V18 (`LC_PERSISTENT_WORLD_STATE_V18_PRESS`) and its match-day save (core, stored, in memory) | V17's fields with morale state V3; the match-day save adds `press` |
| Stored opening V9 | The opening row of a V18 save |
| Export V19 (`LC_PERSISTENT_WORLD_PORTABLE_V19_WORLD_V18`) | Carries a V18 save |
| Draw `LC_TIERED_PRESS_V1`, rule `LC_TIERED_PRESS_OFFICER_V1` | Section 1 |

16 new JSON schemas (the pins in `tests/unit/contracts.test.ts` and `tests/unit/scoring-fixtures.test.ts` move with their comments). The branch counted 694 before `main` was merged into it; **700** in all on `main` at `4fa693b` after the merge (`npm run schemas:check`: "700 JSON Schemas verified", exit 0, 19 December 2026). Every earlier schema file is byte-identical. New load codes: `PRESS_RECORD_MISSING`, `PRESS_RECORD_UNEXPECTED`, `PRESS_HASH_MISMATCH`, `PRESS_SEASON`, `PRESS_ORDER`; on replay `LC_TIERED_PRESS_TOPIC` and `LC_TIERED_PRESS_ORDER`. New careers start as V18; no new career starts as V17.

## 3. The upgrade (item 173, Q10)

A V17 career at a season opening shows on Home the words of design 8.2 with the button "Add press conferences". `migrateTieredWorldStateV17ToV18` relabels the morale state as V3, keeps every value and the revision, and refuses once the season has started (`MIGRATION_NOT_AT_SEASON_OPENING`). The same state gives the same V18 bytes; the V17 state is never changed. A V15 or V16 career takes 8B's upgrade first.

## 4. What the user sees (lazy chunk `TieredPress.js`)

- **Home, after a match day with the club's fixture:** "Press conference", "After round N on DATE: won against CLUB.", each question as a group of three radio answers (two wordings each), "Save answers" and "Let the assistant answer", and "If the next match day is played first, the assistant answers this conference." Once answered: the answers, who gave them, and the lines ("NAME: Backed in the press (+2)", "Squad: The side praised in the press (+1)") or "No change to morale." The opponent manager's answers to the same fixture follow as words only.
- **Selection room:** the promise, when one is open.
- **Squad:** "This season's press", every conference with its answers, who answered and the lines.
- **Upgrade offer** for a V17 career at an opening.

Every new line uses names or no person at all (item 164). Views carry the club's own lines only; another club's answers reach the page as words, never as points.

## 5. Budgets

**Bundle (item 173, Q11).** First measured with `npm run build` then `node scripts/bundle-budgets.mjs --measure` on `6cc6a38` and proposed in `8648b3e`; the owner approved the raise (item 205), and under item 201 the final limits were set at the size measured after `main` was merged into the branch, in the budget-file-only commit `8f62410` (merged with pull request #346 at `4fa693b`). Final limits in `docs/BUNDLE_BUDGETS.json`:

| File | Limit before | First measured (`6cc6a38`) | Final limit (`8f62410`) |
| --- | --- | --- | --- |
| `tiered-career.worker.js` raw / gzip | 616,000 / 186,200 | 638,220 / 193,135 | 638,300 / 193,200 |
| `TieredPress.js` raw / gzip (new) | none | 6,223 / 2,536 | 6,300 / 2,600 |
| `TieredCareerApp.js` raw / gzip | 42,100 / 10,500 | 42,756 / 10,623 | 42,800 / 10,700 |
| `tiered-portable.js` raw | 18,300 | 18,391 | 18,400 |
| `offline-manifest.json` raw / gzip | 2,000 / 780 | 2,033 / | 2,100 / 800 |
| Total script gzip, across script files | 587,700, 16 files | | 590,400, 17 files |
| Total other gzip | 85,000 | | 85,100 |
| Precache files | 41 | | 42 |

The first measure proposed 16 script files and 41 precache files; the final limits, measured after `main` was merged in, are 17 and 42. `node scripts/bundle-budgets.mjs` after `npm run build` on `4fa693b` (19 December 2026): exit 0, "Bundle budgets PASS: 95 metrics within budget".

The worker grew by 22,220 raw and 6,935 gzip bytes, above the design's estimate of 9 to 15 KB raw. [Inference] Most of it is the V18 world state paths (play, prepare, close, previews and the upgrade), the new schemas and the press season; the words are in the lazy chunk as planned.

**Import memory (768 MiB, not raised).** Run on `main` at `4fa693b` after the merge (19 December 2026). The input is stage 8B's season-21 export V18 of a V17 career (`s21-v18-of-v16.lcxxvi`, 64,280,017 bytes, sha256 `febd12d7...`, the same file as 8B's measure). `node --import tsx scripts/step8/stage8c-upgrade-export.ts --input s21-v18-of-v16.lcxxvi --output s21-v19-of-v18.lcxxvi`: exit 0; imported in 95 s, upgraded to V18 at the season-21 opening in 3.7 s (the same twice, the V17 state unchanged), wrote export V19 (`LC_PERSISTENT_WORLD_PORTABLE_V19_WORLD_V18`, 64,280,018 bytes, sha256 `6b267332...`) and re-imported it to the same state (Node import 71 s). Then `npm run build` and `node --import tsx scripts/step5/tiered-proof-browser-import.ts --export s21-v19-of-v18.lcxxvi --season 21 --port 4298`, Chromium 141: exit 0, **PASS, peak PSS 653 MiB** of 768 (peak RSS 860 MiB; before 361 MiB, after 614 MiB; import 62 s; page JS heap at most 29 MiB; no page errors; status "Season 21 (2047), tier 2"). One run, with three soak jobs loading the four-core machine; 8B's run of its V18 file peaked at 629 MiB and 8A's at 596 MiB. The input files and the result JSON stay in the agent's scratch folder and are not committed.

## 6. Verification

Linux container, 4 shared cores. Each line: result, command, revision.

| Check | Result | Command | Revision |
| --- | --- | --- | --- |
| Type check | PASS | `npx tsc -b`; `npx tsc -p tsconfig.tools.json --noEmit` | `6cc6a38`; `tsc -b` again on `65505d1` |
| Schemas | PASS (695 verified) | `npm run schemas:check` | `65505d1` |
| Lint and boundaries | PASS | `npm run lint` | `6cc6a38` |
| Stage 8C unit tests | PASS (20) | `npx vitest run tests/unit/tiered-press.test.ts` | `65505d1` |
| Schema pins | PASS (134 with the file above) | `npx vitest run tests/unit/contracts.test.ts tests/unit/scoring-fixtures.test.ts` | `65505d1` |
| 8A, 8B and screen tests | PASS (49) | `npx vitest run tests/unit/tiered-traits.test.ts tests/unit/tiered-morale.test.ts tests/unit/tiered-screens.test.ts` | `6cc6a38` (working tree) |
| Engine checks | PASS | `npm run vectors:check`, `npm run probability:check`, `npm run fixtures:engine` | `6cc6a38` (working tree) |
| Bundle budgets | PASS with the proposed raise | `npm run build`, `node scripts/bundle-budgets.mjs` | `8648b3e`; again on `65505d1` |
| Browser, Chromium | PASS (2) | `npx playwright test -c playwright.ui.config.ts tests/ui/tiered-career-stage8c-press.spec.ts --project=chromium --trace off` | `6cc6a38` (working tree) |
| Browser, Firefox | NOT RUN locally (the CI suite runs it) | | |
| Full unit and browser suites | CI only, see the pull request | `gh workflow run verify.yml --ref step8/press` | final head |
| Import memory | PASS, peak PSS 653 MiB of 768 (section 5) | `scripts/step8/stage8c-upgrade-export.ts`, then `npm run build` and `scripts/step5/tiered-proof-browser-import.ts` | `4fa693b` |
| Schemas after the merge | PASS (700 verified) | `npm run schemas:check` | `4fa693b` |
| Bundle budgets after the merge | PASS (95 metrics) | `npm run build`, `node scripts/bundle-budgets.mjs` | `4fa693b` |

The first unit test run in CI (run 50382993688) failed one assertion: a changed answer in a save whose own hash was left as it was is refused by the save's hash, which the load checks first (as for every match-day version), not by the press record's seal. The test now checks both cases with one exact code each: the untouched save gives `LC_TIERED_WORLD_MATCH_DAY_STATE_HASH_MISMATCH`; the save resealed over the changed record gives `LC_TIERED_WORLD_PRESS_HASH_MISMATCH`. The load order is unchanged.

### 6.1 Soak (owner item 203: merge, then the full soak)

**Method.** `scripts/step8/stage8c-press-soak.ts` at `1434f21` (this branch: `main` `4fa693b` plus the soak script changes listed below; no game rule changed), Linux container, 4 shared cores, managed club `team-12`, seeds `lcxxvi-stage8a-soak-a` to `-f` (a to f below). Every row and log stays in the agent's scratch folder and is not committed. Seasons 1 to 10 of seed a as V18 with the assistant and as V17 give the same opening hashes as the partial runs on `6cc6a38` recorded before the merge, so the merge of `main` changed nothing these runs measure.

Script changes in `1434f21` (soak only): `--version 15 --upgrade-at N` takes a V15 career through 8B's upgrade and then 8C's at one opening; `--break-eleven` plays `promise-break` as the design asks, with the computer's eleven minus the promised player (swapped like for like with the first available squad player of the same kind, played as a user match on the fixture autopilot); each row carries the next opening's morale hash and the process's peak memory; `--checkpoint` and `--resume --from` let a run stopped by a container restart continue from the last season's opening. Resuming was checked once: a name layer run resumed at season 2 from its checkpoint passed every check.

**Scope change, not a full pass.** The design's set (section 11 of the design) is six seeds of 20 seasons as V18 with the assistant and as V17, two seeds of 10 seasons for each user strategy, the upgrade at season 3, the V15 career through 8B and 8C, and a name layer career of 5 seasons. Two container restarts stopped the runs; they were resumed from their checkpoints, and every run in the set has now finished with exit code 0. The strategy runs are 10 seasons on two seeds, as the design says; at the coordinator's direction they are not extended to 20 seasons, because the drift below is flat from season 1. The strategy, upgrade, V15 and name layer runs finished on 22 December 2026 at `5d5c9aa` (the same code; only this document changed).

#### Drift: V18 with the assistant against V17

Season-end mean morale of every player in the league (about 480), the mean over the seasons played. Difference: V18 minus V17 on the same seed and season.

| Seed | Seasons | V17 mean (season range) | V18 mean (season range) | Difference: mean, smallest, largest | Seasons 1 to 10 / 11 on | 10th / 90th percentile V17 / V18 | Median V17 / V18 | Managed club V17 / V18 | Refusals V17 / V18 | Champions (distinct, most titles) V17 / V18 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | 20 | 50.6 (47.5 to 51.4) | 55.8 (51.8 to 56.8) | +5.28, +4.3, +5.9 | +5.24 / +5.32 | 34.5, 64.8 / 39.6, 68.2 | 51.8 / 57.6 | 53.0 / 56.5 | 299 / 253 | 9, 7 / 10, 5 |
| b | 20 | 50.5 (47.4 to 51.4) | 56.1 (51.6 to 57.6) | +5.51, +4.2, +6.3 | +5.33 / +5.70 | 34.4, 64.2 / 40.0, 68.2 | 51.8 / 58.1 | 54.6 / 60.2 | 319 / 251 | 9, 6 / 8, 5 |
| c | 20 | 50.4 (47.5 to 51.6) | 56.1 (51.9 to 57.0) | +5.66, +4.4, +6.3 | +5.63 / +5.68 | 34.4, 64.5 / 39.9, 68.2 | 51.4 / 58.0 | 57.4 / 60.3 | 323 / 257 | 6, 7 / 6, 10 |
| d | 20 | 50.3 (47.5 to 51.2) | 55.8 (51.4 to 57.1) | +5.55, +3.9, +6.0 | +5.32 / +5.78 | 34.4, 64.2 / 40.1, 68.5 | 51.4 / 57.5 | 52.5 / 57.1 | 342 / 255 | 9, 7 / 8, 7 |
| e | 20 | 50.3 (47.4 to 51.3) | 55.7 (51.4 to 57.1) | +5.38, +4.0, +5.9 | +5.33 / +5.44 | 34.7, 64.2 / 39.9, 68.2 | 51.4 / 57.5 | 55.4 / 58.9 | 308 / 273 | 8, 4 / 8, 9 |
| f | 20 | 50.6 (47.5 to 51.6) | 55.8 (51.7 to 57.3) | +5.22, +4.2, +5.9 | +5.17 / +5.27 | 34.9, 64.0 / 40.1, 67.8 | 51.6 / 57.6 | 54.8 / 59.3 | 295 / 263 | 8, 5 / 12, 3 |

Over the 120 paired seasons the difference is +5.43 on average (standard deviation 0.46), between +3.9 and +6.3 in every season, and the same in the first and second halves of each run. Morale bands (0 to 19, 20 to 39, 40 to 59, 60 to 79, 80 to 100), mean players a season over the six seeds: V17 about 1, 93, 267, 115, 1; V18 about 0, 45, 230, 198, 3. Refusals, all clubs: 1,886 in 120 seasons with V17 (15.7 a season), 1,552 with V18 (12.9 a season), 18% fewer. Every V18 run: every close twice identical, every finished save reloaded and replayed to the same morale, no cap broken, 13 or 14 conferences for every club every season (13 when one match gave no question), 17 one-question conferences of the managed club in all, squads 18 to 22, no floor break; seed a `--late 1` and seed b `--late 10` gave the same opening by PRESS and by ADVANCE but for the revision and its hash. Peak memory of one soak process at most 1,235 MiB.

**Verdict: the drift holds across seeds.** Press lifts league season-end mean morale by about 5.4 points on all six seeds, with little spread between seeds (+5.22 to +5.66) and no growth over 20 seasons. The design expected press to be close to neutral (design section 6 and its "Champion loop" risk). [Inference] It is a level shift bounded by the season caps, not a runaway: the gap is reached in season 1 (+3.9 to +4.4) and stays flat. The champion measures move both ways by seed (titles more concentrated on seeds c and e, less on a, b and f), so this soak shows no clear effect on item 153's champion loop.

#### Where the +5 comes from

Press lines a season, the mean of the 120 V18 seasons (all clubs; a player event is one line, a squad-wide event is one line for the squad):

| Reason | Lines a season | Points (rules V1) | Group and cap | [Inference] points a player a season, league average |
| --- | --- | --- | --- | --- |
| `PRESS_CHANCE` (players not in the eleven) | 944 | +1 each | Player, 6 | about +2.0 |
| `PRESS_TEAM_PRAISED` | 87 (squad lines) | +1 to each squad player but Private | Squad, 3 | about +1.5 to +2 (3.6 lines a club a season reach the cap of 3) |
| `PRESS_PRAISED` | 91 | +3, ambition scale | Player, 6 | about +0.6 |
| `PRESS_BACKED` | 34 | +2, loyalty scale | Player, 6 | about +0.1 |
| `PRESS_CRITICISED` | 26 | -3, temperament scale | Player, 6 | about -0.2 |
| `PRESS_TEAM_CRITICISED` | 21 (squad lines) | -1 to each of the eleven but Private | Squad, 3 | about -0.3 |
| `PRESS_RIVAL_PRAISED` | 18 | -1 | Player, 6 | under -0.1 |
| `PRESS_TARGET_SET` | 0.5 | +1 | Squad, 3 | about 0 |

The per-player column is worked from the counts and rule values, not measured: the soak records lines, not each player's press total. On those figures the bench line and team praise give about 85% of the positive points. The computer rule answers a win with C (the bench line) about half the time and a loss with B (the eleven -1 and the bench +1) on a losing run, and a club that answers A to a result praises the squad; no common answer takes points away from a whole group. [Inference] The season-end gap (about 5.4) is larger than one season's raw press points (about 4) because higher morale carries into the next season's opening.

#### Options for the owner (no rule is changed by this pull request)

Any change to the numbers is a new rules version (morale rules V4 or a new press rule id) for new careers only; existing V18 careers keep rules V1, as for every earlier morale change.

- **A. Keep rules V1 as built.** The shift is flat, bounded by the caps and the same on every seed; refusals fall by about 18%. The cost: the design's "close to neutral" is not met, and the band of 60 to 79 holds about 41% of players against 24% under V17.
- **B. Give `PRESS_CHANCE` its own season cap of 2 a player (Recommended).** It is the largest single source (about 2 points a player a season) and the cap leaves every answer and its wording as they are. [Inference] Expected gap about +3 to +4; the share of the bench line above 2 a player is not measured, so a trial soak on two seeds of 10 seasons should confirm it before the owner approves the numbers.
- **C. Make the bench line zero-sum:** the WIN answer C gives the bench +1 and the eleven -1, as the LOSS answer B already does. [Inference] Removes most of the bench line's net effect (gap perhaps +2 to +3) but turns a friendly answer into one that costs the eleven.
- **D. Lower the caps** (Player 6 to 4, Squad 3 to 2). [Inference] Scales the gap down to about +3.5 without changing which answers are positive; strong answers (praise, a broken word) lose reach too.
- **E. Change only the computer rule** (`LC_TIERED_PRESS_OFFICER_V2`: answer a win with B more often). Keeps the user's choices; [Inference] lowers the league-wide shift but not the managed club's when the user answers as the assistant does.

#### Other runs

All finished on 22 December 2026 with exit code 0 and every check passed: every close twice identical, every save reloaded and replayed to the same morale, no cap broken, 14 conferences a club a season, squads 18 to 20, no floor break, peak memory of one process at most 966 MiB.

| Run | Seasons | Result |
| --- | --- | --- |
| `praise`, seeds a and b | 10 each | PASS |
| `critic`, seeds a and b | 10 each | PASS |
| `promise-break` with `--break-eleven`, seeds a and b | 10 each | PASS. 52 promises made, 16 kept, 2 excused, 34 broken |
| V17 upgraded to V18 at season 3, seed a | 5 | PASS. The upgrade gave the same state twice, the old state was unchanged, and morale, captains, bonds and players were kept |
| V15 through 8B and 8C at season 3, seed a | 5 | PASS. V15 to V17: traits were the career-start draws, and the career's own records were kept. V17 to V18: as in the row above |
| Name layer, seed a | 5 | PASS. The managed club's morale is the same as the fictional career's in all five seasons |

#### How much the managed club's own answers matter

Season-end mean morale of the managed club over seasons 1 to 10 on the same seeds. The computer plays its matches.

| Answers | Seed a | Seed b | Mean | Above V17 (no press) |
| --- | --- | --- | --- | --- |
| No press (V17) | 51.0 | 54.0 | 52.5 | |
| Assistant | 56.0 | 59.0 | 57.5 | +5.0 |
| `praise` | 54.1 | 57.3 | 55.7 | +3.2 |
| `critic` | 54.1 | 58.8 | 56.4 | +4.0 |
| `promise-break` (assistant elsewhere) | 57.5 | 60.3 | 58.9 | +6.4 |

**What this shows.** Every style of answering lifts the club above V17. A manager who criticises at every chance does no worse than one who praises, and one who breaks two promises in three has the highest figure. **What it does not show:** an order between the styles. There are two seeds, one club's mean moves by up to about 11 points from one season to the next, and a different answer also changes later results and squads. The finding is that any effect of the style is small beside that movement, not that breaking promises helps.

[Inference] From the rules: a criticised, doubted or misled player is one person in a squad of about 19, and criticism of a player or of a beaten side also gives the players left out +1 each, so an answer meant to be harsh is often neutral or positive for the squad as a whole. The design expected the strategies to differ (section 11 of the design). A smaller league-wide shift (options B and D above) does not by itself make the choice matter more.

`PRESS_WORD_BROKEN` is applied as an event when the next match is played, not as a conference line, so the soak's lines by code show 0 for it; the promise counts give the broken words.

#### Commands

All from the branch worktree with `NODE_OPTIONS=--max-old-space-size=4096`, at most three soak processes at once before the restarts and two after, each with `--output <rows>.jsonl --checkpoint <run>.ckpt.json`; exit codes from the runner's status file.

| Command (`node --import tsx scripts/step8/stage8c-press-soak.ts` plus) | Revision | Exit | Result |
| --- | --- | --- | --- |
| `--version 18 --press assistant --seasons 20 --late 1 --seed lcxxvi-stage8a-soak-a` | `1434f21` | 0 | PASS |
| `--version 18 --press assistant --seasons 20 --late 10 --seed lcxxvi-stage8a-soak-b` | `1434f21` | 0 | PASS |
| `--version 18 --press assistant --seasons 20 --seed lcxxvi-stage8a-soak-c` (and `-d`, `-e`, `-f`) | `1434f21` | 0 each | PASS |
| `--version 17 --seasons 20 --seed lcxxvi-stage8a-soak-a` (and `-b` to `-e`) | `1434f21` | 0 each | PASS |
| `--version 17 --seasons 20 --seed lcxxvi-stage8a-soak-f` | `1434f21`, then `5d5c9aa` | none (stopped by a container restart at season 18); resumed with `--resume v17-f.ckpt.json --from 19`: 0 | PASS |
| `--version 18 --press praise --seasons 10 --seed lcxxvi-stage8a-soak-a` (and `-b`) | `1434f21`, then `5d5c9aa` | 0 each; both resumed after a container restart | PASS |
| `--version 18 --press critic --seasons 10 --seed lcxxvi-stage8a-soak-a` (and `-b`) | `5d5c9aa` | 0 each | PASS |
| `--version 18 --press promise-break --break-eleven --seasons 10 --seed lcxxvi-stage8a-soak-a` (and `-b`) | `5d5c9aa` | 0 each | PASS |
| `--version 17 --upgrade-at 3 --seasons 5 --seed lcxxvi-stage8a-soak-a` | `5d5c9aa` | 0 | PASS |
| `--version 15 --upgrade-at 3 --seasons 5 --seed lcxxvi-stage8a-soak-a` | `5d5c9aa` | 0 | PASS |
| `--version 18 --press assistant --layer --seasons 5 --seed lcxxvi-stage8a-soak-a` | `5d5c9aa` | 0 | PASS |
| `--version 18 --layer --seasons 2 --resume <season-1 checkpoint> --from 2 --seed lcxxvi-stage8a-soak-a` (resume check) | `1434f21` | 0 | PASS |
| Smoke: `--version 18 --press promise-break --break-eleven --seasons 2`, `--version 15 --upgrade-at 2 --seasons 2`, `--version 18 --layer --seasons 1`, seed a | working tree of `1434f21` before its last edit | 0 each | PASS |
| `npx tsc -p tsconfig.tools.json --noEmit`; `npm run lint` | `1434f21` working tree | 0 each | PASS |

Before the merge (`6cc6a38`, kept for the record): V18 assistant and V17 on seed a for 10 seasons, `praise` 5, `critic` 3 of 5 (stopped by a container restart), `promise-break` with the computer's eleven 2, the upgrade at season 2. The V18 assistant and V17 runs are reproduced exactly by the runs above (the same opening hashes, seasons 1 to 10); the praise runs match where they overlap.

## Trial of smaller caps (22 December 2026)

A throwaway copy of the build, not on any branch, played ten seasons on two seeds (`lcxxvi-stage8a-soak-a` and `-b`) with the assistant answering, two processes at a time. A control run with no rule change reproduced the original season exactly. Every run exited 0. "Lift" is the league's mean season-end morale less that of the same seed's V17 career without press, averaged over the ten seasons.

| Variant | Lift, seed a | Lift, seed b |
| --- | --- | --- |
| As built | +5.24 | +5.33 |
| B: `PRESS_CHANCE` capped at 2 points a player a season | +4.10 | +4.04 |
| D: season caps of 4 points a player and 2 a squad | +3.99 | +3.99 |
| B and D together | +3.42 | +3.22 |

Two seeds are enough to show the size of the lift, not to rank B against D. None of the variants was meant to make the answers matter more, and the soak above found that they barely do. The owner left the rules as built until they have played them (item 222).
