# Plan step 9, stage 9B: wash-outs in the three-tier career

**Headline.** In a three-tier career started from now on (world state V20), every tier fixture has a fictional 5% chance of being abandoned without a ball bowled: a no result, 1 point to each club, and no match for any player. Home shows a forecast for the club's next match and the others in its tier that day. An earlier career plays on without rain and may add wash-outs at a season opening. The owner's decisions are items 171, 178 and 206; the plan is [STAGE9B_WASHOUT_PLAN.md](STAGE9B_WASHOUT_PLAN.md).

**The full soak is NOT RUN.** It must finish and be checked before this merges (item 206, Q12); section 7 has the commands.

## 1. The rules as built

- **The draw** (`packages/simulation/src/tiered-weather.ts`). One draw a tier fixture at its own address: the season's seed, domain `WEATHER`, the fixture id, the season number, stage `tier-washout`. Basis points below 500 are a wash-out. No other draw reads or moves with it, so the frozen delivery registry is unchanged and a season's played matches before its first wash-out are the ones it would have had without weather.
- **The forecast.** A second draw (domain `PREDICTION`, stage `tier-washout-forecast`) read from the row of the outcome in `TIERED_WEATHER_CONFIG_V1`. Every band can come before either outcome.
- **On the day.** A washed-out fixture has no elevens, scorecard, ball-by-ball or digest; both clubs' players get a day with no fatigue. It is stored as tier match completion V3.
- **Tables.** Played 1, no result 1, 1 point each, no net run rate. Two level clubs take 1 head-to-head point each from it.
- **Players.** Matches, innings and figures count only fixtures with a ball bowled (Q4).
- **Morale.** No step at all (Q5).
- **Press.** No result question; a wash-out is left out of the form span and neither breaks nor extends a losing streak; a promise of a place whose next match is washed out is excused (Q6).
- **Internationals** never wash out (Q1). There is no gate money (Q8).
- **The club's own fixture.** The player learns of the wash-out when they press "Play match" or play the day (Q10). The page is never told earlier.

### 1.1 Readings and additions the plan left open

- **Season record V3 keeps the season's seed.** The plan has an import re-derive each finished season's draws from its seed, and no earlier record stored that seed.
- **The bench question after a wash-out** compares with the club's last played eleven, since a wash-out has none.
- **Results carry result version V2 in every V20 season,** so a V20 and a V19 career from one base seed part from season 2 on even if no fixture is washed out. Within season 1 they are the same up to the first wash-out.
- **The view carries a little more than plan 7.3 lists:** beside `{ fixtureId, band }` it has the clubs' names for those fixtures (the public schedule), the 5% rate and the three bands' chances (from the config). It never has the draw, the seed or the outcome.
- **The upgrade button.** Stage E2b has no button of its own for world state V18 to V19. "Add wash-outs" is offered to a V18 or a V19 career at a season opening, and takes a V18 career through both steps at once. An older career takes its earlier upgrades first, as before.

## 2. Versions (nothing existing is widened)

| New version | Why |
| --- | --- |
| Tier match completion V3 (`LC_T20_TIER_MATCH_COMPLETION_V3`) | A wash-out: no elevens, scorecard or outcome |
| Season progress V3, season state V3 | Hold completion V3 beside the earlier ones |
| Finished-season record V3, row scope `COMPLETED_TIERED_SEASON_RECORD_V3` | The same, with the season's seed. A career upgraded after season 1 keeps its V2 rows and adds V3 rows |
| Weather config V1 (`LC_TIERED_WEATHER_CONFIG_V1`) with draw V1 and forecast V1 | The numbers, named and hashed in the world state (Q13) |
| World state V20 (`LC_PERSISTENT_WORLD_STATE_V20_WASHOUTS`) and its match-day save | V19's fields and `weather` |
| Stored opening V11 | The opening row of a V20 save |
| Export V21 (`LC_PERSISTENT_WORLD_PORTABLE_V21_WORLD_V20`) | Carries a V20 save |

20 new JSON schemas: 727 before, 747 now. No earlier schema file changed. New refusals: `IMPORT_WASHOUT_CHECK_MISSING`, `IMPORT_WASHOUT_MISMATCH`, `RESUME_WASHOUT_MISMATCH` and `USER_MATCH_WASHED_OUT`. The persistence package may not import the simulation, so an import takes the draw check from its caller and refuses V21 without one.

**Earlier versions unchanged, shown by tests:** the pinned season without weather gives its pinned hash; a V20 season at a rate of 0 gives that same hash once the result's version label is put back; a V19 career plays on with no wash-out and no forecast and exports as V20; the V19 state is untouched by its upgrade.

## 3. What the player sees

- **Home, next match:** "Wet: about a 39% chance of no play." beside the pitch report, the same line for each match in the club's tier that day, and "Wash-outs are fictional: each fixture has a 5% chance. The forecast is a guide, not a promise."
- **"Play match" on a washed-out fixture:** the eleven is checked, no match screen opens, the day is played, and Home says "HOME v AWAY: abandoned without a ball (rain). No result, 1 point each."
- **Results:** the same line, with "No ball bowled" where a match offers its replay. **Tables:** the NR column counts it.
- **An earlier career at a season opening:** the offer "Add wash-outs", which cannot be undone. While a match already started for the club's next fixture waits for its result, the offer is refused: finish that match or play the day first, and wash-outs can be added at the next season opening. The words are the same whether or not the fixture would be a wash-out. The page checks this, because only it can see the match link; the career worker does not hold it. "Play match" keeps the page busy until that link is saved.
- **A damaged career continued in a new copy (#357):** the copy takes each finished season's record as it was stored, V3 for seasons finished with wash-outs and V2 for those before.

## 4. Rates measured

[Fictional numbers, not a claim about real weather.] Draws only, 2,016,000 fixtures over 12,000 season seeds, 22 December 2026:

| | Expected | Measured |
| --- | --- | --- |
| Washed out | 5% | 5.00% |
| Fair: washed out | 0.70% | 0.69% |
| Unsettled: washed out | 7.32% | 7.36% |
| Wet: washed out | 38.71% | 38.60% |

Every count is within 1.6 standard deviations of its expected value. A smaller sample of 1,200 seasons gave 1 to 17 wash-outs a season, median 8. The unit test repeats the measure on 100,000 fixtures.

## 5. Tests

- `tests/unit/stage9b-washouts.test.ts` (new, 24 tests): the draw, the forecast, the rate-0 season, the day, tables, morale, press, statistics, head-to-head, replayed days, forged saves, the upgrade, the club's own fixture, what a view may carry, and a whole V20 season played, exported and imported.
- `tests/ui/stage9b-washouts.spec.ts` (new, 4 tests, Chromium and Firefox): the forecast, "Play match" on a washed-out fixture, the table, a reload, an export and an import; the upgrade offer; its refusal while a started match waits, for a washed-out and a dry fixture, with the finished match's result kept.
- `tests/unit/stage9b-recovery.test.ts` (new, 2 tests): a career with season 1 finished on V19 and season 2 with wash-outs, its newest save damaged with a wash-out in the season under way and again after that season: the copy holds the same records, opens, plays the lost day the same, and exports. The damaged original is unchanged row for row.
- `tests/unit/tiered-recovery.test.ts` (from #357): its edit set test now makes a V20 career, as the game does, and its edit set row is still copied.
- **Existing browser specs.** Six start a career with a random id and then need matches with a ball bowled, so about one run in twenty or more would have met rain. `dryStart` in `tests/ui/tiered-career-helpers.ts` fixes that first id in the test, on a season with no wash-out before round 8. They now block the offline copy in Chromium as every Firefox context already does. No assertion changed.
- **Existing unit specs.** A season's completions may now be wash-outs, so six tests and three scripts narrow or cast the type. No assertion changed but the two schema counts.

## 6. Bundle

Measured with `npm run build`, then `npm run budgets:check`, at `a869442` (#353, #357 and #359 merged): **FAIL**, 10 limits exceeded. No limit is raised here; the owner decides, and item 201 has the final limits measured after `main` is merged.

| File (raw / gzip) | Limit | Measured | Proposed | What the growth buys |
| --- | --- | --- | --- | --- |
| `TieredCareerApp.js` | 55,200 / 14,900 | 56,955 / 15,458 | 57,000 / 15,500 | The forecast, the abandonment line, the results wording and the refusal while a started match waits |
| `TieredPress.js` | 6,300 / 2,600 | 6,728 / 2,675 | 6,800 / 2,700 | The "Add wash-outs" offer |
| `tiered-base.js` | 59,900 / 19,100 | 62,517 / 19,810 | 62,600 / 19,900 | The V20 format checks |
| `tiered-career.worker.js` | 674,900 / 204,400 | 688,122 / 207,818 | 688,200 / 207,900 | The draw, forecast, tables, morale, press, upgrade, export and import |
| Total script | 2,387,000 / 641,700 | 2,392,600 / 643,444 | 2,392,700 / 643,500 | All of the above but the worker |

The forecast was first built into `PitchPanels.js`, which exhibitions and the eight-team career also load. It now sits in the three-tier page's own code, and `PitchPanels.js` is within its limit.

## 7. Soak

`scripts/step9/stage9b-washout-soak.ts` plays careers day by day, commits each day as the game does, and after every season exports, imports and reloads the career and plays on from the copy. It exits 1 if a fixture does not match its draw, a club has not played 14, a player gains a match from a wash-out, a squad or balance rule breaks, a close is not the same twice, or the reloaded career differs.

**Smoke, 22 December 2026** (seed `lcxxvi-stage8a-soak-a`, managed `team-12`, one process on a shared machine; every run exit 0, every reload and replayed close identical). This is a check of the harness and says nothing about balance.

| Run | Arguments | Wash-outs | Time |
| --- | --- | --- | --- |
| V20 paired with V19, 1 season | `--seasons 1` | 8 of 168; all 24 fixtures before the first wash-out the same in both | 391 s |
| V19, wash-outs added at season 2 | `--version 19 --upgrade-at 2 --seasons 2 --checkpoint P` | 0, then 8 | 428 s |
| The same career resumed for season 3 | `--version 19 --upgrade-at 1 --resume P --from 3 --seasons 3` | 7 | 435 s |
| V17 through three steps at one opening, name layer | `--version 17 --upgrade-at 1 --seasons 1 --layer` | 8 | 209 s |
| From an edit set, 1 season | `--seasons 1 --no-pair --edited` | 8 | 191 s |

After the paired, V19 and V17 runs had started, the harness changed to count the managed club's last conference of a season: their conference counts read one low. Nothing else in them changes.

**Full soak: NOT RUN.** Give each run its own `--output` and `--checkpoint`:

```bash
export NODE_OPTIONS=--max-old-space-size=6144
# Six paired seeds
for s in a b c d e f; do node --import tsx scripts/step9/stage9b-washout-soak.ts --seasons 20 --seed lcxxvi-stage8a-soak-$s --output pair-$s.jsonl --checkpoint pair-$s; done
# The upgrade at season 3, the chain from V17 with the name layer, and an edited career
node --import tsx scripts/step9/stage9b-washout-soak.ts --version 19 --upgrade-at 3 --seasons 20 --output up3.jsonl --checkpoint up3
node --import tsx scripts/step9/stage9b-washout-soak.ts --version 17 --upgrade-at 3 --seasons 20 --output chain.jsonl --checkpoint chain
node --import tsx scripts/step9/stage9b-washout-soak.ts --seasons 20 --no-pair --layer --output layer.jsonl --checkpoint layer
node --import tsx scripts/step9/stage9b-washout-soak.ts --seasons 20 --no-pair --edited --output edited.jsonl --checkpoint edited
```

That is 320 career seasons. The smoke took 3.2 to 7.3 minutes each, so [Inference] 17 to 39 hours in one process, or about half with two; later seasons carry larger saves and may be slower. An interrupted run continues with `--resume` and `--from`.

**The 21-season import within 768 MiB: NOT RUN.** It needs a 20-season V20 career from the soak (a `--checkpoint` file), measured with `scripts/step5/tiered-proof-browser-import.ts`. `scripts/step9/stage9b-upgrade-export.ts` makes the same input from a V19 or V20 export.

## 8. Checks

Local runs on a shared Linux container. `7accbb8` and `34e50b4` came before the forecast moved out of `PitchPanels.js`; the CI unit shards ran after it.

| Command | Revision | Result |
| --- | --- | --- |
| `npm run typecheck` | `5af4d75` and the soak edits | PASS (exit 0) |
| `npm run lint` | the same | PASS (exit 0) |
| `npm run build` | `5af4d75` | PASS (exit 0) |
| `npm run schemas:check` | `5af4d75` | PASS: 747 schemas verified |
| `npm run budgets:check` | `5af4d75` | **FAIL**: 10 limits, section 6 |
| `npx vitest run tests/unit/stage9b-washouts.test.ts` | `7accbb8` | 23 of 24 passed; the failing test listed the wrong expected field names, was corrected, and passed on its own in `dca1cff` |
| 16 touched or related unit files, one at a time | `7accbb8` and `dca1cff`'s changes | 15 PASS; `scoring-fixtures` FAIL on its schema count (246, now 266), then PASS at `34e50b4` |
| Unit suite, four shards (`pr-gate` run 51086358920) | `5af4d75` | PASS |
| Browser smoke (the same run) | `5af4d75` | PASS |
| `static-checks` (the same run) | `5af4d75` | **FAIL**: the bundle budgets |
| `stage9b-washouts.spec.ts`, Chromium and Firefox | `5af4d75` | PASS, 2 tests each |
| `stage9b-washouts.spec.ts`, the two started-match tests, Chromium | the final tests on the build before the fix (`5af4d75`) | FAIL, as intended: nothing was refused. Finishing the match then gave `TIERED_SEASON_USER_MATCH_WASHED_OUT` |
| `stage9b-washouts.spec.ts`, Chromium and Firefox | `fde1508` | PASS, 4 tests each |
| `tiered-career-stage4c.spec.ts`, Chromium | `fde1508` | PASS |
| `npx vitest run tests/unit/stage9b-washouts.test.ts tests/unit/managed-binding.test.ts` | `fde1508` | PASS, 35 tests |
| `typecheck`, `lint`, `build`, `schemas:check` (747) | `fde1508` | PASS |
| `npm run budgets:check` | `fde1508` | **FAIL**: the same 10 limits, section 6 |
| `typecheck`, `lint`, `build`, `schemas:check` (747) | `a869442` | PASS |
| `npm run budgets:check` | `a869442` | **FAIL**: the same 10 limits, section 6 |
| `stage9b-washouts`, `tiered-career-saves` (recovery), `tiered-career-stage4c`, `break-glass` and `player-editor-e2b-careers` specs, Chromium and Firefox | `a869442` | PASS, 30 tests |
| Unit: `stage9b-washouts`, `tiered-user-match`, `tiered-saves`, `title-continue` | `a869442` | PASS, 59 tests |
| Unit: `tiered-recovery`, `managed-binding` | the working tree committed as `24c879c` | PASS, 18 tests |
| Unit: `stage9b-recovery` | `a869442` and the new test file | PASS, 2 tests |
| The other 18 specs that open a three-tier career, Chromium | `5af4d75` | PASS |
| `tiered-career-stage5a-replay.spec.ts`, Firefox | `5af4d75` | PASS |
| The other changed specs in Firefox; every spec on Windows | | NOT RUN |
| `verify.yml` on this branch | | NOT RUN |
| Full soak and 21-season import | | NOT RUN |
