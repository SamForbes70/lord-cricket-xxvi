# Stage D slice D1: one-day fixture autopilot V2 (`LC_ODI_FIXTURE_CAPTAIN_V2`)

**Status.** Part A is the registration, committed (`9c49d0d`) before any V2 code was written or any V2 match was played. Parts B to D were added after the runs. Research plus a policy module: by the registered gate A8 (gate 2 failed), V2 is not wired into the game yet; nothing the game plays today changes.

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

## Part B: results

Everything below ran after the registration (`9c49d0d`) and the code commit (`34bfb29`); the measurement seeds ran only after the choice was committed (`a4cddad`). The holdout was not read. Record files stay in `/home/user/lcx-data/d1/ap2/` (outside the repository). Values: `d1-autopilot-v2-analysis.json`; choice `fit/ap2-choice.json`; gates `fit/ap2-gate1-s4b3.json` and `fit/ap2-gate2-sa01.json`.

### B1. The fit (fitting seeds, 400 matches each, s4b-3, the candidate on both sides)

| Candidate | `aP` / `aM` / bowling | 1st inns runs | Run rate, overs 1-10 / 11-40 / 41-50 | 1st inns wickets | All out, inns 1 / 2 | Chase success | J_ap train | J_ap validation | Within ±5%, train / validation |
| --- | --- | ---: | --- | ---: | --- | ---: | ---: | ---: | --- |
| Real train | | 266.0 | 4.79 / 5.14 / 7.80 | 8.00 | 0.325 / 0.356 | 0.522 | | | |
| ap2-k1 | 2 / 2 / V1 | 292.3 | 5.59 / 5.61 / 8.12 | 8.24 | 0.380 / 0.380 | 0.487 | 46.8 | 50.5 | 14 / 17 |
| ap2-k2 | 1 / 2 / V1 | 291.8 | 4.93 / 5.76 / 8.17 | 8.10 | 0.345 / 0.385 | 0.494 | 27.2 | 64.3 | 12 / 13 |
| ap2-k3 | 2 / 1 / V1 | 281.5 | 5.59 / 4.83 / 8.72 | 7.28 | 0.193 / 0.292 | 0.550 | 114.6 | 227.1 | 12 / 9 |
| ap2-k4 | 1 / 1 / V1 | 280.8 | 4.93 / 4.94 / 8.82 | 7.10 | 0.163 / 0.307 | 0.544 | 132.0 | 248.5 | 13 / 11 |
| ap2-k5 | 2 / 2 / BEST | 270.5 | 5.01 / 5.11 / 8.10 | 8.26 | 0.360 / 0.367 | 0.522 | 9.38 | 50.7 | 26 / 18 |
| **ap2-k6** | **1 / 2 / BEST** | **271.4** | **4.37 / 5.24 / 8.24** | **8.12** | **0.323 / 0.380** | **0.511** | **8.57** | **77.1** | **19 / 14** |
| ap2-k7 | 2 / 1 / BEST | 264.7 | 5.01 / 4.43 / 8.84 | 7.36 | 0.193 / 0.347 | 0.544 | 88.2 | 203.2 | 15 / 12 |
| ap2-k8 | 1 / 1 / BEST | 263.4 | 4.37 / 4.51 / 8.98 | 7.17 | 0.165 / 0.328 | 0.568 | 127.6 | 253.5 | 12 / 11 |

**Read plainly.** The bowler choice matters most: every `BEST` candidate scores about 20 runs less than its `V1` twin, because the overs no longer go equally to part-time bowlers. Middle-overs aggression 1 (k3, k4, k7, k8) is too slow in the middle and leaves too many wickets for the death, so first innings are rarely bowled out. **The registered rule (A6, smallest train J_ap) chose ap2-k6**, by a small margin over ap2-k5 (8.57 against 9.38). ap2-k5 had more metrics within ±5% on the fitting seeds (26 against 19) and a better validation J_ap; the rule uses train J_ap only, so k6 was chosen as written. ap2-k6 is frozen as `ODI_FIXTURE_CAPTAIN_V2_PARAMS`.

**Deviations from Part A.**
1. **Container restart.** The container restarted while candidate ap2-k5 was running. ap2-k1 to ap2-k4 had finished (their merged records, 400 matches each, were kept: the runs are deterministic, so a re-run gives the same records); ap2-k5's partial job files were deleted and ap2-k5 to ap2-k8 were run again from the start with the same command. No result was seen before the restart.
2. **Output only.** `d1-analyse.ts` gains an optional `--game-bootstrap=<reps>` (default 0, so earlier analyses are unchanged) to give the registered A7 interval of each game value.
3. None other.

### B2. Measurement (measurement seeds, repeats 0 to 19, 2,000 matches per arm)

"**in**" marks a gap within ±5%. Real intervals: match bootstrap, 200 replicates, 95%. V2 intervals: the same over the arm's own 2,000 matches. "SA01" is `synthetic-alpha-01`, the runtime model.

| Metric | Real train (95%) | Real validation (95%) | s4b-3, V2: value (95%); vs train; vs validation | s4b-3, V1: value; vs train; vs validation | SA01, V2: value (95%); vs train; vs validation | SA01, V1: value; vs train; vs validation |
| --- | --- | --- | --- | --- | --- | --- |
| `inn1.runs.mean` | 266.0 (260.0 to 272.3) | 267.9 (254.0 to 282.1) | 269.0 (265.9 to 271.7); +1.2% **in**; +0.4% **in** | 285.4; +7.3%; +6.5% | 168.2 (166.2 to 170.2); -36.7%; -37.2% | 150.0; -43.6%; -44.0% |
| `inn2.runs.mean` | 233.6 (228.2 to 239.2) | 221.1 (207.9 to 230.9) | 234.6 (231.7 to 237.4); +0.4% **in**; +6.1% | 251.9; +7.8%; +13.9% | 145.0 (143.2 to 146.4); -38.0%; -34.4% | 122.5; -47.6%; -44.6% |
| `inn1.runs.sd` | 66.00 (61.80 to 70.60) | 78.85 (70.79 to 86.92) | 63.89 (61.77 to 65.48); -3.2% **in**; -19.0% | 61.21; -7.3%; -22.4% | 48.03 (46.63 to 49.52); -27.2%; -39.1% | 51.17; -22.5%; -35.1% |
| `inn1.runs.p10` | 178.8 (162.0 to 189.0) | 164.6 (116.5 to 191.0) | 185.0 (178.0 to 191.0); +3.5% **in**; +12.4% | 204.9; +14.6%; +24.5% | 106.0 (103.0 to 110.0); -40.7%; -35.6% | 86.00; -51.9%; -47.8% |
| `inn1.runs.p50` | 273.0 (268.0 to 279.0) | 273.0 (258.0 to 286.0) | 272.0 (269.0 to 276.0); -0.4% **in**; -0.4% **in** | 289.5; +6.0%; +6.0% | 167.0 (164.0 to 170.0); -38.8%; -38.8% | 146.0; -46.5%; -46.5% |
| `inn1.runs.p90` | 344.6 (337.0 to 355.0) | 365.2 (348.1 to 388.0) | 346.1 (343.0 to 351.0); +0.4% **in**; -5.2% | 360.0; +4.5% **in**; -1.4% **in** | 232.0 (226.0 to 235.0); -32.7%; -36.5% | 222.0; -35.6%; -39.2% |
| `inn1.overs1to10.runRate` | 4.79 (4.70 to 4.90) | 5.21 (4.97 to 5.45) | 4.35 (4.31 to 4.39); -9.2%; -16.5% | 5.64; +17.8%; +8.4% | 4.54 (4.49 to 4.58); -5.2%; -12.9% | 4.69; -2.1% **in**; -9.9% |
| `inn1.overs11to40.runRate` | 5.14 (5.05 to 5.23) | 5.40 (5.23 to 5.58) | 5.27 (5.22 to 5.32); +2.5% **in**; -2.5% **in** | 5.92; +15.3%; +9.6% | 4.21 (4.18 to 4.24); -18.1%; -22.1% | 4.18; -18.7%; -22.7% |
| `inn1.overs41to50.runRate` | 7.80 (7.62 to 8.03) | 7.89 (7.38 to 8.32) | 8.12 (8.02 to 8.21); +4.2% **in**; +3.0% **in** | 6.17; -20.8%; -21.8% | 5.28 (5.17 to 5.40); -32.2%; -33.0% | 4.68; -39.9%; -40.6% |
| `inn2.overs1to10.runRate` | 5.19 (5.03 to 5.35) | 5.62 (5.30 to 5.89) | 4.87 (4.81 to 4.92); -6.2%; -13.3% | 5.60; +8.0%; -0.3% **in** | 4.62 (4.59 to 4.66); -11.0%; -17.8% | 4.69; -9.5%; -16.5% |
| `inn2.overs11to40.runRate` | 5.37 (5.28 to 5.46) | 5.54 (5.33 to 5.73) | 5.44 (5.39 to 5.50); +1.3% **in**; -1.8% **in** | 5.94; +10.6%; +7.2% | 4.27 (4.23 to 4.30); -20.5%; -23.0% | 4.21; -21.6%; -24.0% |
| `inn2.overs41to50.runRate` | 6.91 (6.70 to 7.14) | 6.78 (6.14 to 7.39) | 6.65 (6.57 to 6.73); -3.8% **in**; -1.9% **in** | 6.05; -12.5%; -10.8% | 4.57 (4.39 to 4.72); -33.8%; -32.5% | 4.51; -34.7%; -33.5% |
| `inn1.wickets.mean` | 8.00 (7.83 to 8.16) | 8.57 (8.24 to 8.82) | 8.05 (7.97 to 8.14); +0.6% **in**; -6.0% | 6.76; -15.5%; -21.1% | 9.89 (9.87 to 9.92); +23.6%; +15.5% | 9.85; +23.1%; +14.9% |
| `inn2.wickets.mean` | 6.67 (6.35 to 6.93) | 6.82 (6.21 to 7.42) | 6.59 (6.43 to 6.73); -1.2% **in**; -3.4% **in** | 5.88; -11.8%; -13.8% | 7.02 (6.88 to 7.17); +5.3%; +2.9% **in** | 7.63; +14.6%; +12.0% |
| `inn1.wicketShare.overs1to10` | 0.163 (0.151 to 0.173) | 0.181 (0.159 to 0.200) | 0.116 (0.111 to 0.121); -29.0%; -36.0% | 0.154; -5.1%; -14.4% | 0.181 (0.174 to 0.186); +10.9%; -0.0% **in** | 0.243; +49.3%; +34.6% |
| `inn1.wicketShare.overs11to40` | 0.468 (0.451 to 0.486) | 0.490 (0.456 to 0.530) | 0.510 (0.502 to 0.518); +9.1%; +4.2% **in** | 0.605; +29.3%; +23.6% | 0.681 (0.673 to 0.689); +45.4%; +39.0% | 0.681; +45.5%; +39.1% |
| `inn1.wicketShare.overs41to50` | 0.369 (0.349 to 0.388) | 0.330 (0.289 to 0.362) | 0.374 (0.366 to 0.383); +1.3% **in**; +13.4% | 0.240; -34.9%; -27.1% | 0.139 (0.130 to 0.146); -62.4%; -57.9% | 0.076; -79.5%; -77.0% |
| `inn1.fow1.over` | 7.96 (7.21 to 8.69) | 6.58 (5.52 to 7.52) | 9.46 (9.17 to 9.82); +18.9%; +43.7% | 9.20; +15.5%; +39.7% | 5.61 (5.39 to 5.81); -29.5%; -14.8% | 4.36; -45.3%; -33.8% |
| `inn1.fow3.over` | 23.58 (22.61 to 24.60) | 21.43 (19.65 to 23.19) | 24.11 (23.74 to 24.63); +2.3% **in**; +12.5% | 23.48; -0.4% **in**; +9.6% | 14.74 (14.47 to 15.08); -37.5%; -31.2% | 12.50; -47.0%; -41.6% |
| `inn1.fow5.over` | 35.67 (34.77 to 36.52) | 33.80 (31.94 to 35.36) | 33.96 (33.55 to 34.40); -4.8% **in**; +0.5% **in** | 32.47; -8.9%; -3.9% **in** | 22.03 (21.66 to 22.39); -38.2%; -34.8% | 19.85; -44.3%; -41.3% |
| `inn1.fow7.over` | 41.85 (41.08 to 42.77) | 39.84 (37.73 to 41.36) | 40.86 (40.55 to 41.21); -2.4% **in**; +2.6% **in** | 38.10; -9.0%; -4.3% **in** | 29.95 (29.60 to 30.33); -28.4%; -24.8% | 26.15; -37.5%; -34.4% |
| `all.dotPct` | 50.27 (49.58 to 50.79) | 51.20 (50.25 to 52.28) | 50.59 (50.32 to 50.91); +0.6% **in**; -1.2% **in** | 51.20; +1.9% **in**; +0.0% **in** | 59.98 (59.84 to 60.13); +19.3%; +17.1% | 63.69; +26.7%; +24.4% |
| `all.fourPct` | 7.99 (7.82 to 8.15) | 8.59 (8.29 to 8.86) | 7.15 (7.04 to 7.22); -10.5%; -16.8% | 9.30; +16.4%; +8.2% | 5.55 (5.51 to 5.60); -30.5%; -35.4% | 5.94; -25.7%; -30.9% |
| `all.sixPct` | 1.67 (1.58 to 1.76) | 2.28 (2.05 to 2.56) | 1.63 (1.59 to 1.66); -2.4% **in**; -28.7% | 1.54; -7.9%; -32.7% | 1.48 (1.45 to 1.51); -11.2%; -35.1% | 1.95; +17.3%; -14.3% |
| `all.boundaryPct` | 9.66 (9.42 to 9.87) | 10.87 (10.41 to 11.31) | 8.77 (8.64 to 8.87); -9.1%; -19.3% | 10.83; +12.2%; -0.4% **in** | 7.03 (6.97 to 7.08); -27.2%; -35.3% | 7.89; -18.3%; -27.4% |
| `all.extras.perInnings` | 12.09 (11.68 to 12.43) | 11.88 (10.92 to 12.61) | 11.32 (11.20 to 11.43); -6.3%; -4.7% **in** | 11.53; -4.6% **in**; -3.0% **in** | 5.03 (4.94 to 5.12); -58.4%; -57.7% | 4.68; -61.3%; -60.6% |
| `all.wides.perInnings` | 7.33 (7.05 to 7.59) | 7.47 (6.81 to 8.05) | 7.15 (7.06 to 7.22); -2.5% **in**; -4.4% **in** | 7.31; -0.2% **in**; -2.2% **in** | 2.28 (2.22 to 2.33); -68.9%; -69.5% | 2.07; -71.7%; -72.3% |
| `all.noBalls.perInnings` | 0.569 (0.512 to 0.646) | 0.679 (0.531 to 0.811) | 0.539 (0.517 to 0.564); -5.3%; -20.6% | 0.546; -4.0% **in**; -19.6% | 0.945 (0.917 to 0.979); +65.9%; +39.0% | 0.820; +44.1%; +20.7% |
| `all.byes.perInnings` | 0.812 (0.735 to 0.917) | 0.861 (0.654 to 1.07) | 0.743 (0.701 to 0.783); -8.5%; -13.7% | 0.744; -8.4%; -13.7% | 1.04 (0.993 to 1.09); +28.1%; +20.8% | 1.10; +36.1%; +28.3% |
| `all.legByes.perInnings` | 3.38 (3.21 to 3.56) | 2.86 (2.55 to 3.20) | 2.89 (2.82 to 2.98); -14.3%; +1.0% **in** | 2.93; -13.3%; +2.2% **in** | 0.760 (0.721 to 0.799); -77.5%; -73.5% | 0.677; -79.9%; -76.3% |
| `inn1.allOut.rate` | 0.325 (0.281 to 0.369) | 0.504 (0.422 to 0.579) | 0.340 (0.320 to 0.359); +4.5% **in**; -32.6% | 0.224; -31.2%; -55.6% | 0.947 (0.938 to 0.958); +191.4%; +87.9% | 0.936; +188.4%; +85.9% |
| `inn2.allOut.rate` | 0.356 (0.311 to 0.398) | 0.418 (0.345 to 0.512) | 0.360 (0.339 to 0.382); +1.2% **in**; -13.8% | 0.176; -50.5%; -57.8% | 0.414 (0.392 to 0.440); +16.2%; -1.0% **in** | 0.509; +42.8%; +21.8% |
| `chase.success` | 0.522 (0.476 to 0.574) | 0.520 (0.434 to 0.602) | 0.523 (0.503 to 0.545); +0.3% **in**; +0.5% **in** | 0.502; -3.7% **in**; -3.5% **in** | 0.584 (0.560 to 0.609); +12.0%; +12.3% | 0.491; -5.8%; -5.6% |
| `chase.under200.success` | 0.947 (0.887 to 0.988) | 1.00 (1.00 to 1.00) | 0.951 (0.924 to 0.976); +0.4% **in**; -5.0% **in** | 0.942; -0.5% **in**; -5.8% | 0.721 (0.694 to 0.743); -23.8%; -27.9% | 0.581; -38.6%; -41.9% |
| `chase.200to249.success` | 0.750 (0.655 to 0.839) | 0.771 (0.629 to 0.896) | 0.722 (0.682 to 0.766); -3.8% **in**; -6.4% | 0.843; +12.4%; +9.3% | 0.245 (0.204 to 0.292); -67.3%; -68.2% | 0.107; -85.7%; -86.1% |
| `chase.250to299.success` | 0.457 (0.375 to 0.535) | 0.485 (0.321 to 0.667) | 0.494 (0.452 to 0.532); +8.1%; +1.8% **in** | 0.570; +24.8%; +17.5% | 0.053 (0.011 to 0.102); -88.5%; -89.1% | 0.015; -96.6%; -96.8% |
| `chase.300to349.success` | 0.295 (0.217 to 0.374) | 0.320 (0.095 to 0.500) | 0.310 (0.274 to 0.349); +5.0%; -3.0% **in** | 0.311; +5.2%; -2.9% **in** | 0.000 (0.000 to 0.000); -100.0%; -100.0% | 0.000; -100.0%; -100.0% |
| `chase.350plus.success` | 0.119 (0.027 to 0.222) | 0.000 (0.000 to 0.000) | 0.107 (0.069 to 0.162); -10.0%; n/a | 0.087; -26.9%; n/a | n/a (n/a to n/a); n/a; n/a | n/a; n/a; n/a |
| `teams.inn1RunsScored.trueSd` | 25.57 (20.47 to 32.99) | 20.10 (10.47 to 47.85) | 7.80 (5.35 to 11.18); -69.5%; -61.2% | 7.67; -70.0%; -61.9% | 2.27 (0.000 to 5.92); -91.1%; -88.7% | 0.000; -100.0%; -100.0% |
| `teams.inn1RunsConceded.trueSd` | 0.000 (0.000 to 17.75) | 21.13 (0.000 to 47.28) | 26.16 (23.78 to 29.00); n/a; +23.8% | 25.31; n/a; +19.8% | 1.38 (0.000 to 5.48); n/a; -93.5% | 3.30; n/a; -84.4% |
| `teams.winShare.trueSd` | 0.161 (0.139 to 0.209) | 0.102 (0.055 to 0.211) | 0.119 (0.108 to 0.137); -25.8%; +16.9% | 0.137; -15.2%; +33.8% | 0.000 (0.000 to 0.040); -100.0%; -100.0% | 0.015; -90.3%; -84.8% |
| Within ±5% | | | train 24 of 41; validation 18 of 41 | train 8 of 41; validation 11 of 41 | train 0 of 41; validation 3 of 41 | train 1 of 41; validation 0 of 41 |

Reference, the tactical captain on s4b-3 (stage 4 record, same seeds): train 25 of 41, validation 20 of 41.

| Arm | Matches | J_ap (train) | Within ±5%, train | Within ±5%, validation |
| --- | ---: | ---: | --- | --- |
| s4b-3, tactical captain (stage 4) | 2,000 | | 25 of 41 | 20 of 41 |
| **s4b-3, V2** | **2,000** | **7.47** | **24 of 41** | **18 of 41** |
| s4b-3, V1 (stage 4) | 2,000 | 213.8 | 8 of 41 | 11 of 41 |
| SA01, V2 | 2,000 | 1,740.5 | 0 of 41 | 3 of 41 |
| SA01, V1 | 2,000 | 1,838.7 | 1 of 41 | 0 of 41 |

**On s4b-3, V2 brings the computer's one-day matches to within one metric of the tactical captain.** First-innings totals 269.0 (real 266.0, +1.2%; V1 285.4, +7.3%); overs 11 to 40 at 5.27 an over (+2.5%; V1 +15%); overs 41 to 50 at 8.12 (+4.2%; V1 -21%); 8.05 first-innings wickets (+0.6%; V1 -16%); first innings bowled out 34.0% of the time (real 32.5%; V1 22.4%); second innings 36.0% (real 35.6%; V1 17.6%); chases won 52.3% (real 52.2%).

**V2's remaining misses on s4b-3, against train** (17 of 41): `inn1.overs1to10.runRate` -9.2% (4.35 against 4.79: powerplay aggression 1 is slower than real; ap2-k5's aggression 2 was +4.7% on the fitting seeds); `inn2.overs1to10.runRate` -6.2%; `inn1.wicketShare.overs1to10` -29.0% and `inn1.fow1.over` +18.9% (the slower powerplay loses fewer early wickets); `inn1.wicketShare.overs11to40` +9.1%; `all.fourPct` -10.5% and `all.boundaryPct` -9.1%; `all.extras.perInnings` -6.3%, `all.noBalls.perInnings` -5.3%, `all.byes.perInnings` -8.5%, `all.legByes.perInnings` -14.3% (the model's, as for the captain, stage 4 B3); chase bands 250 to 299 (+8.1%), 300 to 349 (+5.0%), 350 and over (-10.0%; small real sample); team spread `teams.inn1RunsScored.trueSd` -69.5% and `teams.winShare.trueSd` -25.8% (the world's, stage 3 B4), `teams.inn1RunsConceded.trueSd` not measurable against train.

**Against validation** (23 of 41 miss): as above, plus the known validation drift of stage 4 B4 (six %, four %, boundary %, early wickets and all-out rates all higher in 2023 and 2024).

**On synthetic-alpha-01**, the uncalibrated runtime model, every autopilot is far from real one-day cricket (first innings 168 runs with V2, 150 with V1, against 266; 95% of first innings bowled out). V2 is closer on J_ap (1,740 against 1,839: totals +18 runs, death overs faster) but within ±5% on no metric against train (V1: one, the powerplay run rate, which V2's aggression 1 moves to -5.2%).

### B3. Gates (A8)

| Gate | Rule | V2 | V1 | Result |
| --- | --- | --- | --- | --- |
| 1, s4b-3 | V2 J_ap smaller and at least as many within ±5% (train) | 7.47; 24 | 213.8; 8 | **PASS** |
| 2, synthetic-alpha-01 | the same on the runtime model | 1,740.5; 0 | 1,838.7; 1 | **FAIL** (fewer metrics within ±5%) |

By the registered rule, **V2 is not wired into the game in this pull request.** Its runtime use arrives with the `calibrated-odi-01` release, whose versioned one-day set-up and run records will name the model and the autopilot together (section C below). No persisted format, schema or record changes here, so no ADR is written; ADR 044 is not used.

### B4. The existing autopilot is byte-identical

V1 (`odiFixtureAutopilotStep`) is not edited, and no caller of it changes. Evidence (Linux container, Node 22; main `8b292c1` exported with `git archive` into the agent's scratch directory, built with `npx tsc -b`, against the branch):

| Check | Main `8b292c1` | Branch | Result |
| --- | --- | --- | --- |
| One-day V1 corpus: 100 frozen corpus seeds, `runFixtureODI` (V1 on both sides, synthetic-alpha-01), per-case final event hash, event count and scorecard SHA-256 (scratch script, not committed) | SHA-256 of the 100 rows `ea757fee...c995a` | `ea757fee...c995a` | IDENTICAL |
| T20 corpus, `npm run corpus:node` (100 matches): 300 events, scorecard and chain files | | | IDENTICAL (byte for byte); the summary differs only in wall-clock `elapsedMs` (rows without it: SHA-256 `520fd0b2...58fb41` on both) |
| D1 harness, V1 on synthetic-alpha-01, repeats 0 to 9 (1,000 records) against the stage 1 record `game/base-autopilot` (made on an earlier `main`) | | | 1,000 of 1,000 records IDENTICAL |
| D1 harness, V1 on s4b-3, repeat 0 (100 records) against the stage 4 record `game/s4-autopilot` | | | 100 of 100 records IDENTICAL |
| Frozen one-day and tournament fixtures: `tests/unit/odi-match.test.ts` (`odi:rules`), `rollout-tournaments-compat` (a one-day series part-way through continues to the same results and stored run hash), `rollout-rosters-compat`, `playable-generated-stage15`, `roster-odi-match`, `scenario-mode-stage12`, `super-over-stage14` | | PASS | see Part C |

## Part C: what wiring remains

**Status (3 December 2026, branch `stage-d/odi-tournament-rollout`, not merged).** Items 1 to 5 are done for the `calibrated-odi-01` tournament step ([ADR 046](../../decisions/ADR-046-GAMEPLAY-MODEL-ONE-DAY-TOURNAMENTS.md)): `LC_TOURNAMENT_RUN_V3` names the model and V2, new one-day tournaments, tours and auctions write it, and their computer-run fixtures use V2 for both sides. Item 6 holds: the tactical captain's fallback, exhibitions, scenarios, rain matches and every existing run and save keep V1. The fixtures for item 5 were written by main at `2e2b98e` in `tests/fixtures/odi-tournaments/`.

V2 exists as a tested policy module (`packages/simulation/src/odi-autopilot-v2.ts`: `LC_ODI_FIXTURE_CAPTAIN_V2`, `ODI_FIXTURE_CAPTAIN_V2_PARAMS`, `odiFixtureAutopilotStepV2`), exported from `@lcxxvi/simulation` and used by no game path. To put it into play for new one-day computer-run matches, with the `calibrated-odi-01` release:

1. **Run record.** A new one-day tournament run records its model and its autopilot. `LC_TOURNAMENT_RUN_V2` cannot: its `modelId` accepts T20 gameplay models only. Add a new version (for example `LC_TOURNAMENT_RUN_V3`: V1's fields plus `modelId`, `modelHash` and `odiAutopilotPolicyId: "LC_ODI_FIXTURE_CAPTAIN_V2"`), add it to `AnyTournamentRunSchema`, keep V1 and V2 accepted and written back byte for byte, extend `sameTournamentRunModel` (`packages/persistence/src/index.ts`), regenerate the JSON Schemas and update the pinned schema counts, and record it in an ADR (the next free number; 044 if still free).
2. **Run creation.** `newRun` in `apps/web/src/tournament/TournamentsApp.tsx` writes the new version for a new one-day run (curated, user-made, tour, auctioned).
3. **Worker request.** `TournamentWorkerRequest` (`apps/web/src/tournament/simulate-next.ts`) carries the run's autopilot (not persisted); `checkedTournamentModel` accepts the one-day model for `ODI`.
4. **Simulated fixtures.** `playTournamentFixture` (`runner.ts`) and `playGeneratedFixture` (`generated-roster.ts`) call `odiFixtureAutopilotStepV2` instead of `odiFixtureAutopilotStep` only when the run names V2; a V1 run keeps V1. The one-day set-up (`LC_ODI_SETUP_V2`, section 7 item 7 of `D1_ODI_CALIBRATION.md`) and the roster one-day set-up must carry the model.
5. **Tests.** A V1 one-day run (`tests/fixtures/rollout-tournaments/`) continues byte for byte; a new run plays every computer fixture with V2 (a replay test of a V2 fixture); the browser test of a one-day tournament.
6. **Not changed by design.** The tactical captain's fallback, the exhibition AI opponent's fallback, scenarios, `runFixtureODI`, rain matches and every saved match keep V1. Careers are T20 only.

If the owner wants V2 for synthetic-alpha-01 one-day tournaments before `calibrated-odi-01`, that is an owner decision against gate 2 (it is closer on J_ap but within ±5% on no metric); steps 1 to 5 would then name `synthetic-alpha-01` with V2.

## Part D: verification and reproduce

Linux container, Node 22, `NODE_OPTIONS=--max-old-space-size=4096`, branch `stage-d/odi-autopilot-v2`. The pull request description gives the final head and its results; Part B4 the byte-identity runs.

```bash
D=/home/user/lcx-data/d1 F=docs/pavilion/stage-d/fit P=docs/pavilion/stage-d/fit/s4b-3-pack.json A=/home/user/lcx-data/d1/ap2
# fit (fitting seeds; one candidate at a time, two jobs each)
for k in 1 2 3 4 5 6 7 8; do bash scripts/stage-d/d1-run-game.sh $A/fit-k$k 400 20 --model=$P --driver=autopilot-v2:ap2-k$k; done
node --import tsx scripts/stage-d/d1-autopilot-v2.ts choose $D/real-train.json $D/real-validation.json $F/ap2-choice.json \
  $(for k in 1 2 3 4 5 6 7 8; do echo ap2-k$k=$A/fit-k$k/records.json; done)
# measurement (after the choice)
bash scripts/stage-d/d1-run-game.sh $A/v2-s4 2000 0 --model=$P --driver=autopilot-v2
bash scripts/stage-d/d1-run-game.sh $A/v2-sa01 2000 0 --driver=autopilot-v2
bash scripts/stage-d/d1-run-game.sh $A/v1-sa01 2000 0 --driver=autopilot
bash scripts/stage-d/d1-run-game.sh $A/v1-s4-r0 100 0 --model=$P --driver=autopilot
node --import tsx scripts/stage-d/d1-autopilot-v2.ts gate $D/real-train.json $F/ap2-gate1-s4b3.json v2=$A/v2-s4/records.json v1=$D/game/s4-autopilot/records.json
node --import tsx scripts/stage-d/d1-autopilot-v2.ts gate $D/real-train.json $F/ap2-gate2-sa01.json v2=$A/v2-sa01/records.json v1=$A/v1-sa01/records.json
node --import tsx scripts/stage-d/d1-analyse.ts --real-train $D/real-train.json --real-validation $D/real-validation.json \
  --game calibrated-odi-01-s4/autopilot-v2=$A/v2-s4/records.json --game calibrated-odi-01-s4/autopilot=$D/game/s4-autopilot/records.json \
  --game synthetic-alpha-01/autopilot-v2=$A/v2-sa01/records.json --game synthetic-alpha-01/autopilot=$A/v1-sa01/records.json \
  --game calibrated-odi-01-s4/captain=$D/game/s4-captain/records.json \
  --bootstrap=200 --game-bootstrap=200 --out docs/pavilion/stage-d/d1-autopilot-v2-analysis.json
```

**Attribution.** Real targets contain information from Cricsheet (https://cricsheet.org/), made available under the Open Data Commons Attribution License (ODC-By) 1.0, https://cricsheet.org/licensing/. Only derived aggregates are in this repository; no raw Cricsheet file is committed.
