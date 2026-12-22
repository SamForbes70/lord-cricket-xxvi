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

### 6.1 Soak (partial)

`scripts/step8/stage8c-press-soak.ts` on `6cc6a38`, seed `lcxxvi-stage8a-soak-a`, managed club `team-12`, one process at a time. A V18 season takes about 4 to 5 minutes here (about 100 seconds of play; the rest is the per-day press replay, the double close and the reload check), so the design's full set (six seeds of 20 seasons twice, two seeds of 10 for each strategy) would take well over a day on this container. What ran:

| Run | Seasons | Result |
| --- | --- | --- |
| V18, assistant, `--late 1` | 10 | PASS: every close twice identical, every finished save reloaded and replayed to the same morale, season 1 answered by PRESS and left to ADVANCE gave the same opening but for the revision and its hash; 14 conferences for every club every season; no cap broken; squads 18 to 20 |
| V17 on the same seed (comparison) | 10 | PASS (close twice identical; squads 18 to 21) |
| V18, `praise` | 5 | PASS |
| V18, `critic` | 3 of 5 | PASS for the 3 seasons played (stopped by a container restart) |
| V18, `promise-break` (A to every SLUMP, the computer's eleven) | 2 | PASS: 6 promises made, 4 kept, 2 broken (-4 before the temperament scale), none excused; managed season-end mean 48.9 and 50.8 against the assistant's 48.9 and 50.7 |
| V17 upgraded to V18 at season 2's opening, then V18 | 2 | PASS: the upgrade the same twice, the V17 state unchanged, morale, captains, bonds and players kept; 14 conferences for every club in season 2 |

Measures (V18 assistant against V17, same seed, 10 seasons):

| Measure | V17 | V18 assistant |
| --- | --- | --- |
| Season-end mean morale, seasons 1 to 10 | 47.5 to 51.2 | 51.8 to 56.1 |
| 10th / 90th percentile (typical) | 34 / 65 | 38 / 68 |
| Refusals, all clubs | 161 | 133 |
| Tier 1 champion's refusals / bottom four's | 0 / 23 | 3 / 28 |
| Distinct champions / most titles / longest run | 4 / 5 (team-05) / 5 | 7 / 3 (team-05) / 3 |
| Managed club's season-end mean (average) | 51.0 | 56.0 |

[Inference] Press lifts season-end morale by about 5 points across the league, mostly from the +1 "chance" lines to players left out (the computer rule answers a win with C half the time, and a loss with B when on a losing run) and from praise; the caps hold it there. The design expected press to be close to neutral (section 12, "Champion loop"); one seed of 10 seasons cannot say more, and the champion measures differ by seed. Strategies against the assistant on the same seed, managed club's season-end mean: `praise` 47.5, 49.7, 48.0, 53.2, 53.0 against 48.9, 50.7, 50.2, 55.3, 55.2; `critic` 48.1, 49.2, 45.7 against 48.9, 50.7, 50.2: within 5 points, as the design's proposed acceptance asks. No conference had one question (no no-result or tied tier match on this seed). The computer rule never gave MODEST_AIMS or CAPTAIN_DOUBTED, as its table says.

NOT RUN: the other five seeds; 20 seasons; the upgrade at season 3 (run at season 2); the second seed for each strategy and seasons beyond those listed; the V15 career through 8B and 8C at one opening; the name layer career; `promise-break` with the computer's eleven minus the subject (the script plays the computer's eleven; see its header). All can be run with the script's flags, for example `NODE_OPTIONS=--max-old-space-size=6144 node --import tsx scripts/step8/stage8c-press-soak.ts --version 18 --press assistant --seasons 20 --seed lcxxvi-stage8a-soak-b`.
