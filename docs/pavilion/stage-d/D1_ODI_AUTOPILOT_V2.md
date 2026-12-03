# Stage D slice D1: one-day fixture autopilot V2 (`LC_ODI_FIXTURE_CAPTAIN_V2`)

**Status.** Part A is the registration, committed before any V2 code is written or any V2 match is played. Parts B to D are added after the runs.

**Authority.** Owner decisions of 3 December 2026 (`docs/decisions/OWNER_DECISIONS_2026-12-03.md`, recorded in pull request #235), decision 4: before `calibrated-odi-01` is released, the one-day autopilot gets its own pull request as a new, versioned autopilot change; the existing autopilot version stays unchanged for every saved match. Owner decisions of 1 December (`docs/decisions/OWNER_DECISIONS_2026-12-01.md`), decision 3: the autopilot is measured first and any fix goes in its own pull request. Owner decisions of 2 December, B4: the one-day holdout is read once, at release; it is not read here.

**Base.** Branch `stage-d/odi-autopilot-v2` from `main` at `8b292c1`.

## Part A: registration

### A1. The problem, from the stage 4 record

The fixture autopilot (`odiFixtureAutopilotStep` in `packages/simulation/src/odi-match.ts`; its replay cases name it `LC_FIXTURE_CAPTAIN_V1`) plays every computer-run one-day match: the matches of one-day tournaments between the world's clubs (`apps/web/src/tournament/runner.ts`) and of one-day tours and auctioned tournaments (`apps/web/src/tournament/generated-roster.ts`). It never sets a batting plan, so every batter bats at aggression 2, intent `NORMAL`, all innings; it gives each over to the eligible bowler with the fewest balls bowled, keeps the default bowling plan and never moves the field.

On the stage 4 candidate s4b-3 (`docs/pavilion/stage-d/fit/s4b-3-pack.json`, components SHA-256 `cdafa8a6ea5bf75f20d8cd3245448d44eba232e8308bc44e7f527e16539fe08d`), measurement seeds, 2,000 matches (`D1_STAGE4_ODI_CALIBRATION.md`, Part B2): first-innings totals 285 against 266 real train (+7.3%); run rate 5.64 / 5.92 / 6.17 in overs 1 to 10 / 11 to 40 / 41 to 50 against 4.79 / 5.14 / 7.80; 6.76 first-innings wickets against 8.00; first innings bowled out 22% against 33%; 8 of 41 headline metrics within ±5% of train (the tactical captain: 25).

### A2. What stays fixed

- `odiFixtureAutopilotStep` (V1) is not edited. Every caller that uses it today keeps it: tournament runs already stored, the tactical captain's fallback (`apps/batch/src/tactical-match.ts`), the exhibition AI opponent's fallback (`apps/web/src/match/ai-opponent.ts`), scenarios, `runFixtureODI`, every test and fixture.
- No engine, generator, probability pack, random stream, rule, model, registry entry or `DELIVERY_STAGE_PACK` value changes. V2 only issues existing `LC_ODI_MATCH_V1` commands (`SET_BATTING_PLAN`, `SET_BOWLER`, `ADVANCE` and the V1 commands) through the accepted command pipeline.
- Data and harness: the D1 cohort and splits (`d1-splits.json`), real train and validation records in `/home/user/lcx-data/d1/` (outside the repository), the harness `scripts/stage-d/d1-odi-game.ts` and metrics `scripts/stage-d/odi-metrics.ts` unchanged except for a new driver. The holdout is not read.

### A3. V2: public information only

V2 reads only what V1 reads and what the match screen shows: the innings score, wickets, legal balls, target, which batters are in, the bowling ledger (balls bowled, previous over's bowler), fatigue, and the batting and bowling sides' own known XI ratings. It reads no seed, no random draw, no future delivery and nothing about the opposition that is not on the scorecard. It is pure and deterministic.

**Batting rule** (a parameterised copy of the batting half of `LC_ODI_TACTICAL_CAPTAIN_V2`, `packages/ai/src/odi-captain.ts`; the simulation package may not import `@lcxxvi/ai`, so it is a deliberate copy, checked against the captain by a unit test). With `balls` the innings' legal balls, `remaining = max(1, 300 - balls)`, `inHand = 10 - wickets`, and in a chase `req = max(0, target - runs) x 6 / remaining`:

1. Phase default. Overs 1 to 10 (`balls < 60`): aggression `aP`, intent `NORMAL`. Overs 11 to 40 (`balls < 240`): aggression `aM`, intent `ROTATE`. Overs 41 to 50: aggression 3, intent `NORMAL`.
2. Chase state. In a chase, aggression is 4 if `req > 10.5`, 3 if `req > 7.5`, 1 if `req < 4.2`, else 2; intent is `NORMAL` if `req > 8`, `ROTATE` if `req < 4.5`, else the phase default.
3. First-innings death. With no target, in overs 41 to 50 with `inHand >= 5`: aggression 4.
4. Wickets in hand. If `inHand <= 5` and `remaining > 90` and (no target or `req <= 7.5`): aggression at most 1, intent `ROTATE`, or `PROTECT` if `inHand <= 3`.

The captain's rule is this rule with `aP = 2` and `aM = 2`.

**When the rule acts.** In phase `READY`, before advancing, V2 sets the plan of the striker and then of the non-striker if either batter's current plan differs from the rule's (one `SET_BATTING_PLAN` command at a time, by the batting side). Otherwise it advances one over, as V1 does. Because an over stops at a wicket, a new batter's plan is set before they face a ball.

**Bowler choice** (parameter `bowling`):
- `V1`: V1's choice (fewest balls bowled, then player id).
- `BEST`: as V1's eligibility (bowling style, not the keeper, not the previous over's bowler, fewer than 60 balls); preference by ODI control + movement + variation, less fatigue / 90, less 30 for a bowler with 12 balls or fewer left before over 41 (the T20 fixture captain V2 rule with the one-day quota), ties by player id code point; the first preference after whom the rest of the innings can still be bowled (`canCompleteFixtureBowling`, `packages/simulation/src/fixture-policy-v2.ts`, 50 overs, 10 an over each), else the first preference.

Toss, choice of innings, batting order, bowling plan and field stay as V1.

### A4. Candidates (the whole family; nothing else is tried)

| Candidate | `aP` | `aM` | `bowling` |
| --- | ---: | ---: | --- |
| ap2-k1 | 2 | 2 | V1 |
| ap2-k2 | 1 | 2 | V1 |
| ap2-k3 | 2 | 1 | V1 |
| ap2-k4 | 1 | 1 | V1 |
| ap2-k5 | 2 | 2 | BEST |
| ap2-k6 | 1 | 2 | BEST |
| ap2-k7 | 2 | 1 | BEST |
| ap2-k8 | 1 | 1 | BEST |

Why these: the stage 4 record shows V1 scoring too fast in overs 1 to 40 and too slowly in overs 41 to 50, with too few wickets. The captain's rule (k1, k5) adds death-overs acceleration, a chase rule and a wickets-in-hand guard; the lower `aP` and `aM` values test whether the computer side, facing the autopilot's weaker bowling, needs a lower early and middle tempo than the captain; `BEST` tests whether the overs-sharing bowler choice, which gives part-time bowlers as many overs as the best, is part of the gap.

### A5. Fitting sample and objective

- **Fitting sample.** 400 matches per candidate, corpus repeats 20 to 23 (the D1 fitting seeds), V2 candidate on both sides, model s4b-3, common seeds for every candidate. Measurement seeds (repeats 0 to 19) feed no choice.
- **Objective.** J_ap = sum over 13 metrics of (gap in % / 5)^2, the gap of the game value against **real train**: `inn1.runs.mean`, `inn2.runs.mean`, `inn1.overs1to10.runRate`, `inn1.overs11to40.runRate`, `inn1.overs41to50.runRate`, `inn2.overs1to10.runRate`, `inn2.overs11to40.runRate`, `inn2.overs41to50.runRate`, `inn1.wickets.mean`, `inn2.wickets.mean`, `inn1.allOut.rate`, `inn2.allOut.rate`, `chase.success`. These are the quantities a batting tempo and bowler choice act on; skill spread, extras and team spread are the model's or the world's.

### A6. The choice rule

The V2 candidate is the one with the smallest J_ap on the fitting sample. Ties (equal to 0.001) go to `bowling = V1`, then to the lower candidate number. Validation is reported, not used. The choice is committed (`fit/ap2-choice.json`) before any measurement-seed run of V2.

### A7. Measurement (after the choice)

Measurement seeds, repeats 0 to 19, **2,000 matches per arm**, the same autopilot on both sides:

| Arm | Model | Autopilot | Source |
| --- | --- | --- | --- |
| 1 | s4b-3 | V2 (the choice) | new run |
| 2 | s4b-3 | V1 | the stage 4 record (`/home/user/lcx-data/d1/game/s4-autopilot`), reused; repeat 0 re-run on this branch and compared record for record |
| 3 | synthetic-alpha-01 (the runtime model) | V2 | new run |
| 4 | synthetic-alpha-01 | V1 | new run (the stage 1 record has 1,000 matches); its first 1,000 records compared with the stage 1 record (`base-autopilot`) |
| ref. | s4b-3 | the tactical captain | the stage 4 record, reused |

Reported for every arm: the 41 headline metrics with their gap against train and validation and the ±5% verdict, real 95% intervals from a match bootstrap (200 replicates, as in D1), a 95% bootstrap interval of each V2 arm's own value (200 replicates over its matches), the count within ±5%, and J_ap.

### A8. Wiring rule (fixed now)

- **V2 replaces nothing that exists.** It is used only by new one-day computer-run matches, through a versioned record, and never by a stored run, saved match, export, scenario or fixture.
- **Gate 1 (s4b-3).** If V2 does not beat V1 on s4b-3 (measurement seeds, train: smaller J_ap and at least as many metrics within ±5%), V2 is not wired anywhere; the result is reported.
- **Gate 2 (the runtime model).** V2 is wired now for new one-day computer-run matches on `synthetic-alpha-01` only if, on synthetic-alpha-01 (arms 3 and 4, train), V2 has a smaller J_ap than V1 and at least as many metrics within ±5%. If gate 2 fails, the runtime wiring waits for the `calibrated-odi-01` release, whose versioned one-day set-up and run records will name both model and autopilot, and this pull request stops at the research and the policy module, saying exactly what wiring remains.
- Whatever the gates say, any persisted record that names the autopilot is widened only by a new version literal, the old one stays accepted, and the change is recorded in a new ADR (044).

### A9. Stop conditions and deviations

All eight candidates run; there is no adaptive step. Any deviation from this registration is listed in Part B with its reason.
