# Stage D slice D1, stage 4: early wickets, leg-byes and byes (research only)

**Status: research only.** Nothing here changes the game. `synthetic-alpha-01`, the one-day engine, the generator, the probability packs, the model registry, every default, every persisted format and all game behaviour stay unchanged. Every candidate is research data under `docs/pavilion/stage-d/fit/` and is never registered. The one-day holdout (2025-01-01 onward, 126 matches) is not read.

**Authority.** Owner decisions of 2 December 2026 (`docs/decisions/OWNER_DECISIONS_2026-12-02.md`): B1 (the D1 cohort), B2 (pre-registered fitting of the one-day model), B3 (team spread aims at real full members; stage 3 proposed it as a separate later world-generator release, so it is not redone here), B4 (the holdout is read once, at release). Owner decisions of 1 December (`docs/decisions/OWNER_DECISIONS_2026-12-01.md`), decision 3: the autopilot is measured and committed first and any fix goes in its own pull request.

**Base.** Branch `stage-d/odi-calibration-stage4` from `main` at `c147b23` (stage 3 merged in PR #232). Start point: the stage 3 candidate **s3c-3** (`fit/s3c-3-pack.json`, components SHA-256 `45bd46ae9a63dfba66c17b90d43b5e689b0a4c6d4b66459c45864d0558b29e86`).

## Part A: registration (committed before any stage 4 code is written or candidate is run)

### A1. What stays fixed

- **Data.** The D1 archive (`odis_json.zip`, SHA-256 `9a508b6fbc1f777d8bebee531273496a17323a2079392cb38cade7342313a70e`, held outside the repository; checked against `d1-splits.json` on 2 December before this registration), the D1 cohort and splits. Train (2015-07-05 to 2022-12-31, 549 matches) for every fitting step; validation (2023-01-01 to 2024-12-31, 153 matches) only for the choice and the report; holdout not read.
- **Harness.** `scripts/stage-d/d1-odi-game.ts` with `odi-research-generator.ts`, unchanged except for the one new optional research key in A2. Its identity tests must pass before any run, and a new test must show that the A2 key, absent or zero, reproduces s3c-3 ball for ball.
- **Fitting sample.** 400 matches per candidate, corpus repeats 20 to 23, the one-day tactical captain (`LC_ODI_TACTICAL_CAPTAIN_V2`) on both sides, common seeds for every candidate. Measurement seeds (repeats 0 to 19) feed no fitting step or choice.
- **Everything else in s3c-3.** A stage changes only the values it names; every other s3c-3 value is held.

### A2. Terms and their representation

Every term is an integer coefficient in basis points on a feature of 10,000 bp, added to the term list of an existing probability category, normalised by the existing probability service (integer weights, BigInt arithmetic, the frozen `EXP_LUT`). No term adds, removes or reorders a draw, a draw address or a category: the run draw after a miss or pad keeps its three categories ("0", "1", "4") in the same order.

| Stage | Term | Where it acts | Values |
| --- | --- | --- | --- |
| 4a | `missRunsBp.PAD` (L) | the "1" and "4" categories (tied) of the run draw after a PAD, which scores leg-byes | 1 |
| 4a | `missRunsBp.MISS` (B) | the "1" and "4" categories (tied) of the run draw after a MISS, which scores byes | 1 |
| 4b | `dismissalPhaseBp.ODI_EARLY` (E) | the bowled and lbw categories after a miss or pad, overs 1 to 10 (stage 3a's term) | 1 |
| 4b | `runsPhaseBp.ODI_MIDDLE.GROUND["4"]` (g4M), `["1"]` (g1M) | stage 3b's ground run values, overs 11 to 40 only | 2 |
| 4b | AERIAL contact intercept, overs 11 to 40 (aM) | stage 1's aerial term, overs 11 to 40 only | 1 |
| 4b | catch-chance term, overs 11 to 40 (cM) | stage 1's aerial and edge catch-chance term, overs 11 to 40 only | 1 |

`missRunsBp` is a new optional key of the research delivery component. Absent (every existing model and pack, and every earlier candidate), the research generator behaves exactly as before. A future pack would carry it the same way; no other change to the generator is needed.

Why these 4b terms: in stage 3a, moving E from -7,500 to -12,100 took overs 1 to 10 to 1.30 wickets per 10 overs but lifted overs 11 to 40 from 5.96 to 6.32 an over, mostly through fours (6.79% to 7.47%) and sixes (2.07% to 2.28%), with non-boundary runs up 3%. The middle-overs run values (g4M, g1M, aM) are the stage 3b levers for exactly those three quantities. Overs 11 to 40 also take too few wickets on s3c-3 (1.03 per 10 overs against 1.27 on the fitting seeds), which cM addresses directly and which also moves the dismissal mix toward caught.

### A3. Order of fitting

**4a, then 4b from 4a's choice.** Leg-byes come first because they add about three runs an innings across all phases; 4b's run values then absorb that. The stage 4 candidate is 4b's choice.

### A4. Objective

J_s4 = J + ((wides per innings - real) / 0.3)^2 + ((no-balls per innings - real) / 0.1)^2 + ((leg-byes per innings - real) / 0.3)^2 + ((byes per innings - real) / 0.1)^2.

J is D1's objective unchanged (`d1-fit.ts` `OBJECTIVE_TERMS`); the first two added terms are stage 3c's J_x. Fit J_s4 is against the train split, validation J_s4 against the validation split, both on the same fitting records. Extras are per innings over both innings.

### A5. Stage 4a: leg-byes and byes

- **Start:** s3c-3 (fitting-seed records from stage 3 reused, not rerun). On those records: leg-byes 0.375 and byes 0.989 runs per innings.
- **Targets** (train, both innings): leg-byes **3.378**, byes **0.812** runs per innings.
- **Rule:** L += 10,000 x ln(real leg-byes / game leg-byes) / s_L; B += 10,000 x ln(real byes / game byes) / s_B. Slope s: the positive secant of that value over the 4a history (the start included; the last candidate against the most recent earlier candidate that differs in that value), otherwise 1.0. Bounds ±30,000; rounded to the nearest 100.
- **Candidates** s4a-1 to s4a-3 at most. Stop early when both are within ±2.5% of train, or when a step changes no value.
- **Choice:** D1's rule with J_s4 over s3c-3 and every 4a candidate: eligible when fit J_s4 is at most 1.5 times the smallest; chosen: the eligible candidate with the smallest validation J_s4 (ties: smaller fit J_s4).

### A6. Stage 4b: early wickets with a compensating middle-overs block, jointly

- **Start:** 4a's choice. Frozen: everything except E, g4M, g1M, aM and cM.
- **Targets** (train, first innings): overs 1 to 10 wickets per 10 overs **1.303** (E); overs 11 to 40 four % **6.515** (g4M), non-boundary runs per legal ball NB = run rate / 6 - (4 x four % + 6 x six %) / 100 **0.519** (g1M), six % **1.273** (aM), wickets per 10 overs **1.272** (cM).
- **Rule.** Each step moves all five values at once from the last candidate, each toward its own target (diagonal, joint):
  - E += 10,000 x (ln real - ln game wickets per 10 overs, overs 1 to 10) / s, default s = 0.8 (stage 3a's own evidence: ln(1.885 / 1.298) over 0.46 units of E is 0.81); bounds [-30,000, 0];
  - g4M, g1M, aM: stage 3b's rule for overs 11 to 40 (A6 of the stage 3 record): 10,000 x (ln real - ln game) / s, defaults 0.8, 0.5 and 0.8; bounds ±20,000, ±20,000 and ±30,000;
  - cM += 2,400 x ln(real / game wickets per 10 overs, overs 11 to 40) / 0.63 (stage 1's rule written in log form; 2,400 the base catch opportunity, 0.63 the real caught share); no secant; bounds [-2,400, 6,000]; rounded to the nearest 50;
  - slope s for E, g4M, g1M and aM: the secant of the last candidate against the most recent earlier 4b candidate (start included) that differs in that value, when positive; otherwise the default. **Guard:** the slope is clamped to [0.5, 2] times its default, because the five values move together and a secant can carry another value's effect;
  - E, g4M, g1M and aM rounded to the nearest 100.
- **Candidates** s4b-1 to s4b-6 at most. Stop early when E's target, four %, and NB are within ±2.5% of train and six % and middle wickets within ±5% (the two noisier rates), all on the last candidate; or when a step changes no value.
- **Choice (registered band rule).** Over 4b's start and every 4b candidate:
  1. eligible when fit J_s4 is at most 1.5 times the smallest fit J_s4, **and** both overs 1 to 10 wickets per 10 overs and the overs 11 to 40 run rate (first innings) are within ±5% of train;
  2. chosen: the eligible candidate with the smallest validation J_s4 (ties: smaller fit J_s4);
  3. if no candidate passes step 1, stage 4b has failed its aim: the choice falls back to D1's rule with J_s4 alone, and the failure is reported.
  The band condition is added because stage 3a showed that J and the validation split (whose early wickets are 1.55) can prefer a candidate that leaves the early-wicket gap open.

### A7. Measurement after the choice

Run only after the 4b choice is fixed and committed:
- the stage 4 candidate with the tactical captain on both sides, **2,000 matches** (repeats 0 to 19);
- the stage 4 candidate with the fixture autopilot, **2,000 matches** (repeats 0 to 19);
- reference: the stage 3 records of s3c-3 (captain and autopilot, 2,000 each, same seeds), reused.

**Metric set.** Every D1 headline metric (41: `HEADLINE_METRICS` in `odi-metrics.ts`) against train and validation, each with the ±5% verdict and the real split's match-bootstrap 95% interval (200 replicates); the first-innings ball mix by phase; the dismissal mix. Every metric outside ±5% is listed with its reason, for both drivers and both splits.

**Autopilot.** It holds aggression at 2 all innings; stage 3 measured first-innings totals of +10%. It is measured and reported here. Fixing it would be a separate versioned autopilot change in its own pull request (owner decision 3, 1 December), not part of this stage.

### A8. Validation drift (report only)

A per-year table of the real first-innings figures (run rate, four % and six % by phase, wickets per 10 overs in overs 1 to 10, totals) for 2015 to 2024, from the train and validation records only. It is reported as a known validation drift. It feeds no fitting step and no choice; the fit stays on train only.

### A9. Stop conditions

- Any harness error (`RECORD_MISMATCH`, `NO_PROGRESS`, an identity test failure) stops the fit until it is explained.
- Step limits are hard limits: no further candidate after a limit, whatever the result.
- No step reads the holdout.
- Any departure from this registration is reported as a deviation, with its reason, next to the results.

## Part B: results

Everything below was run after the Part A registration (commit `b1470f4`) and the code commit (`78454a4`), on the fitting seeds for the fit, and on the measurement seeds only after the 4b choice was committed (`af11166`). The holdout was not read. Record files stay in `/home/user/lcx-data/d1/` (outside the repository); every candidate's parameters and pack are in `fit/` (`s4a-*`, `s4b-*`), step outputs in `fit/s4-steps/`, choices in `fit/s4a-choice.json` and `fit/s4b-choice.json`. Measurement values: `d1-stage4-analysis.json`; drift table: `d1-stage4-drift.json`.

### B1. The fit (fitting seeds, 400 matches each, captain on both sides)

Real train targets: leg-byes 3.38 and byes 0.81 runs per innings; overs 1 to 10 wickets per 10 overs 1.30; overs 11 to 40 run rate 5.14, four % 6.51, non-boundary runs per ball (NB) 0.519, six % 1.27, wickets per 10 overs 1.27; first-innings runs 266.0.

| Cand. | Values moved (bp) | Wkts / 10 overs, overs 1-10 / 11-40 | 1st inns runs | Run rate by phase | Overs 11-40: four % / NB / six % | Leg-byes / byes | Fit J_s4 | Validation J_s4 | Chosen |
| --- | --- | --- | ---: | --- | --- | --- | ---: | ---: | --- |
| s3c-3 (4a start) | none | 1.88 / 1.03 | 270.2 | 4.79 / 5.30 / 7.61 | 6.73 / 0.534 / 1.33 | 0.38 / 0.99 | 236 | 314 | |
| **s4a-1** | **PAD 22,000; MISS -2,000** | 1.88 / 1.02 | 272.5 | 4.99 / 5.31 / 7.62 | 6.78 / 0.533 / 1.34 | 2.82 / 0.79 | **165** | **254** | **4a choice** |
| s4a-2 | PAD 24,000; MISS -1,800 | 1.88 / 1.03 | 272.9 | 5.03 / 5.31 / 7.62 | 6.77 / 0.534 / 1.33 | 3.29 / 0.81 | 169 | 259 | |
| s4a-3 | PAD 24,400; MISS -1,700 | 1.88 / 1.02 | 272.9 | 5.04 / 5.31 / 7.62 | 6.76 / 0.534 / 1.33 | 3.37 / 0.82 | 172 | 263 | |
| s4b-1 | E -12,100; g4M -7,000; g1M -11,700; aM -2,500; cM 0 | 1.28 / 1.45 | 261.5 | 5.09 / 5.15 / 7.49 | 6.58 / 0.524 / 1.19 | 2.91 / 0.81 | 141 | 236 | |
| s4b-2 | E -11,900; g4M -7,200; g1M -11,900; aM -2,100; cM -500 | 1.30 / 1.19 | 278.3 | 5.08 / 5.40 / 7.64 | 6.91 / 0.540 / 1.38 | 2.93 / 0.80 | 128 | 236 | |
| **s4b-3** | **E -11,900; g4M -7,900; g1M -12,700; aM -2,600; cM -250** | **1.30 / 1.33** | **267.6** | **5.08 / 5.21 / 7.58** | **6.62 / 0.528 / 1.25** | 2.91 / 0.80 | **127** | **231** | **4b choice, stage 4 candidate** |

(4b moved only E, g4M, g1M, aM and cM; s4a-1's PAD and MISS values are held. Fitting-seed values for s4b-3 also: first-innings wicket share in overs 1 to 10 0.158 (real 0.163), first wicket at over 7.8 (real 8.0), caught 66.6% of dismissals (real 63.4%), bowled 15.8% (17.4%), lbw 7.0% (10.1%).)

**What happened, read plainly.**
- **4a.** The leg-bye term needed a large value (+22,000 to +24,400 bp), as expected: synthetic-alpha-01 gives a pad only a 3% chance of any run. The first step brought leg-byes from 0.38 to 2.82 and byes from 0.99 to 0.79; two secant steps then put both within ±2.5% (s4a-3: 3.37 and 0.82), and the stage stopped by rule. The choice rule then picked **s4a-1**, not the on-target s4a-3: the validation split's leg-byes are 2.86, and the extra leg-bye runs lift the powerplay run rate (4.79 to 5.04 against a real 4.79), which J sees. The rule was followed as written, so the stage 4 candidate carries leg-byes about 16% below train (and within 2% of validation).
- **4b.** The first joint step moved E from -7,500 to -12,100 and the middle-overs block at the same time. It already put both band metrics in range (1.28 wickets and 5.15 an over) but overshot middle-overs wickets (1.45, cM to 0); two more steps settled every target within its tolerance (s4b-3: 1.30, four % 6.62, NB 0.528, six % 1.25, wickets 1.33), and the stage stopped by rule after three of its six allowed candidates. Every 4b candidate was in band; the band rule chose **s4b-3**, which also has the smallest fit J_s4 of the whole stage. The trade-off that drove the stage 3a choice is gone: compensating in the middle overs at the same time removes the 6.3-an-over middle period that early-wicket removal caused in stage 3a.
- **The stage 4 candidate is s4b-3**, components SHA-256 `cdafa8a6ea5bf75f20d8cd3245448d44eba232e8308bc44e7f527e16539fe08d` (`fit/s4b-3-pack.json`, `registered: false`). Its values on top of s3c-3: leg-bye term +22,000 and bye term -2,000 (new key `missRunsBp`); bowled and lbw term overs 1 to 10 -11,900 (was -7,500); overs 11 to 40 ground "4" -7,900 (was -6,500), ground "1" -12,700 (was -11,200), aerial intercept -2,600 (was -1,900), catch-chance term -250 (was -850). Every value is an integer bp coefficient on a 10,000 bp feature, normalised through BigInt arithmetic and `EXP_LUT`.

**Deviations from Part A.**
1. **Output only.** The first run of `d1-stage4.ts choose` (stage 4a) wrote every candidate's full metric set into the choice file. The command was changed to write only the choice rows, and the 4a choice was regenerated from the same records (commit `a3438ec`). The rule, the inputs and the choice (s4a-1) are unchanged.
2. None other. The step limits and stop rules ran mechanically (`scripts/stage-d/d1-stage4-run.sh`).

### B2. Measurement (repeats 0 to 19; captain and autopilot, 2,000 matches each)

"**in**" marks a gap within ±5%. Real intervals: match bootstrap, 200 replicates, 95% (P2.5 to P97.5) of each split. `calibrated-odi-01-s4` is s4b-3.

| Metric | Real train (95%) | Real validation (95%) | calibrated-odi-01-s4/captain: value, vs train, vs validation | calibrated-odi-01-s4/autopilot: value, vs train, vs validation |
| --- | --- | --- | --- | --- |
| `inn1.runs.mean` | 265.96 (259.96 to 272.29) | 267.91 (254.00 to 282.09) | 263.67; -0.9% **in**; -1.6% **in** | 285.35; +7.3%; +6.5% |
| `inn2.runs.mean` | 233.63 (228.18 to 239.24) | 221.06 (207.86 to 230.88) | 231.47; -0.9% **in**; +4.7% **in** | 251.90; +7.8%; +13.9% |
| `inn1.runs.sd` | 66.00 (61.80 to 70.60) | 78.85 (70.79 to 86.92) | 69.16; +4.8% **in**; -12.3% | 61.21; -7.3%; -22.4% |
| `inn1.runs.p10` | 178.80 (162.00 to 189.01) | 164.60 (116.49 to 191.04) | 170.00; -4.9% **in**; +3.3% **in** | 204.90; +14.6%; +24.5% |
| `inn1.runs.p50` | 273.00 (268.00 to 279.00) | 273.00 (257.98 to 286.01) | 270.00; -1.1% **in**; -1.1% **in** | 289.50; +6.0%; +6.0% |
| `inn1.runs.p90` | 344.60 (337.00 to 355.00) | 365.20 (348.10 to 388.00) | 350.00; +1.6% **in**; -4.2% **in** | 360.00; +4.5% **in**; -1.4% **in** |
| `inn1.overs1to10.runRate` | 4.79 (4.70 to 4.90) | 5.21 (4.97 to 5.45) | 5.00; +4.5% **in**; -3.9% **in** | 5.64; +17.8%; +8.4% |
| `inn1.overs11to40.runRate` | 5.14 (5.05 to 5.23) | 5.40 (5.23 to 5.58) | 5.20; +1.2% **in**; -3.8% **in** | 5.92; +15.3%; +9.6% |
| `inn1.overs41to50.runRate` | 7.80 (7.62 to 8.03) | 7.89 (7.38 to 8.32) | 7.40; -5.1%; -6.2% | 6.17; -20.8%; -21.8% |
| `inn2.overs1to10.runRate` | 5.19 (5.03 to 5.35) | 5.62 (5.30 to 5.89) | 4.86; -6.3%; -13.5% | 5.60; +8.0%; -0.3% **in** |
| `inn2.overs11to40.runRate` | 5.37 (5.28 to 5.46) | 5.54 (5.33 to 5.73) | 5.50; +2.5% **in**; -0.7% **in** | 5.94; +10.6%; +7.2% |
| `inn2.overs41to50.runRate` | 6.91 (6.70 to 7.14) | 6.78 (6.14 to 7.39) | 6.30; -8.8%; -7.0% | 6.05; -12.5%; -10.8% |
| `inn1.wickets.mean` | 8.00 (7.83 to 8.16) | 8.57 (8.24 to 8.82) | 8.23; +2.8% **in**; -4.0% **in** | 6.76; -15.5%; -21.1% |
| `inn2.wickets.mean` | 6.67 (6.35 to 6.93) | 6.82 (6.21 to 7.42) | 6.50; -2.5% **in**; -4.7% **in** | 5.88; -11.8%; -13.8% |
| `inn1.wicketShare.overs1to10` | 0.163 (0.151 to 0.173) | 0.181 (0.159 to 0.200) | 0.157; -3.6% **in**; -13.1% | 0.154; -5.1%; -14.4% |
| `inn1.wicketShare.overs11to40` | 0.468 (0.451 to 0.486) | 0.490 (0.456 to 0.530) | 0.499; +6.6%; +1.9% **in** | 0.605; +29.3%; +23.6% |
| `inn1.wicketShare.overs41to50` | 0.369 (0.349 to 0.388) | 0.330 (0.289 to 0.362) | 0.344; -6.8%; +4.4% **in** | 0.240; -34.9%; -27.1% |
| `inn1.fow1.over` | 7.96 (7.21 to 8.69) | 6.58 (5.52 to 7.52) | 7.61; -4.5% **in**; +15.5% | 9.20; +15.5%; +39.7% |
| `inn1.fow3.over` | 23.58 (22.61 to 24.60) | 21.43 (19.65 to 23.19) | 21.70; -7.9%; +1.3% **in** | 23.48; -0.4% **in**; +9.6% |
| `inn1.fow5.over` | 35.67 (34.77 to 36.52) | 33.80 (31.94 to 35.36) | 31.95; -10.4%; -5.5% | 32.47; -8.9%; -3.9% **in** |
| `inn1.fow7.over` | 41.85 (41.08 to 42.77) | 39.84 (37.73 to 41.36) | 39.78; -5.0% **in**; -0.1% **in** | 38.10; -9.0%; -4.3% **in** |
| `all.dotPct` | 50.27 (49.58 to 50.79) | 51.20 (50.25 to 52.28) | 51.65; +2.7% **in**; +0.9% **in** | 51.20; +1.9% **in**; +0.0% **in** |
| `all.fourPct` | 7.99 (7.82 to 8.15) | 8.59 (8.29 to 8.86) | 7.60; -4.9% **in**; -11.5% | 9.30; +16.4%; +8.2% |
| `all.sixPct` | 1.67 (1.58 to 1.76) | 2.28 (2.05 to 2.56) | 1.54; -7.6%; -32.5% | 1.54; -7.9%; -32.7% |
| `all.boundaryPct` | 9.66 (9.42 to 9.87) | 10.87 (10.41 to 11.31) | 9.14; -5.3%; -15.9% | 10.83; +12.2%; -0.4% **in** |
| `all.extras.perInnings` | 12.09 (11.68 to 12.43) | 11.88 (10.92 to 12.61) | 11.53; -4.6% **in**; -3.0% **in** | 11.53; -4.6% **in**; -3.0% **in** |
| `all.wides.perInnings` | 7.33 (7.05 to 7.59) | 7.47 (6.81 to 8.05) | 7.26; -0.9% **in**; -2.8% **in** | 7.31; -0.2% **in**; -2.2% **in** |
| `all.noBalls.perInnings` | 0.569 (0.512 to 0.646) | 0.679 (0.531 to 0.811) | 0.540; -5.2%; -20.6% | 0.546; -4.0% **in**; -19.6% |
| `all.byes.perInnings` | 0.812 (0.735 to 0.917) | 0.861 (0.654 to 1.07) | 0.809; -0.4% **in**; -6.1% | 0.744; -8.4%; -13.7% |
| `all.legByes.perInnings` | 3.38 (3.21 to 3.56) | 2.86 (2.55 to 3.20) | 2.92; -13.7%; +1.8% **in** | 2.93; -13.3%; +2.2% **in** |
| `inn1.allOut.rate` | 0.325 (0.281 to 0.369) | 0.504 (0.422 to 0.579) | 0.394; +21.3%; -21.8% | 0.224; -31.2%; -55.6% |
| `inn2.allOut.rate` | 0.356 (0.311 to 0.398) | 0.418 (0.345 to 0.512) | 0.343; -3.8% **in**; -17.9% | 0.176; -50.5%; -57.8% |
| `chase.success` | 0.522 (0.476 to 0.574) | 0.520 (0.434 to 0.602) | 0.531; +1.9% **in**; +2.1% **in** | 0.502; -3.7% **in**; -3.5% **in** |
| `chase.under200.success` | 0.947 (0.887 to 0.988) | 1.00 (1.00 to 1.00) | 0.917; -3.2% **in**; -8.3% | 0.942; -0.5% **in**; -5.8% |
| `chase.200to249.success` | 0.750 (0.655 to 0.839) | 0.771 (0.629 to 0.896) | 0.727; -3.1% **in**; -5.7% | 0.843; +12.4%; +9.3% |
| `chase.250to299.success` | 0.457 (0.375 to 0.535) | 0.485 (0.321 to 0.667) | 0.474; +3.8% **in**; -2.2% **in** | 0.570; +24.8%; +17.5% |
| `chase.300to349.success` | 0.295 (0.217 to 0.374) | 0.320 (0.095 to 0.500) | 0.299; +1.2% **in**; -6.5% | 0.311; +5.2%; -2.9% **in** |
| `chase.350plus.success` | 0.119 (0.027 to 0.222) | 0.000 (0.000 to 0.000) | 0.134; +12.5%; n/a | 0.087; -26.9%; n/a |
| `teams.inn1RunsScored.trueSd` | 25.57 (20.47 to 32.99) | 20.10 (10.47 to 47.85) | 9.67; -62.2%; -51.9% | 7.67; -70.0%; -61.9% |
| `teams.inn1RunsConceded.trueSd` | 0.000 (0.000 to 17.75) | 21.13 (0.000 to 47.28) | 28.71; n/a; +35.8% | 25.31; n/a; +19.8% |
| `teams.winShare.trueSd` | 0.161 (0.139 to 0.209) | 0.102 (0.055 to 0.211) | 0.110; -31.6%; +7.9% | 0.137; -15.2%; +33.8% |
| Within ±5% | | | train 25 of 41; validation 20 of 41 | train 8 of 41; validation 11 of 41 |

**Count within ±5%** (same seeds; the s3c-3 arms are stage 3's records, reused):

| Arm | Matches | Train | Validation |
| --- | ---: | --- | --- |
| s3c-3, captain (stage 3) | 2,000 | 21 of 41 | 12 of 41 |
| **s4b-3, captain** | **2,000** | **25 of 41** | **20 of 41** |
| s3c-3, autopilot (stage 3) | 2,000 | 10 of 41 | 9 of 41 |
| **s4b-3, autopilot** | **2,000** | **8 of 41** | **11 of 41** |

**First-innings ball mix by phase and dismissal mix** (both innings for dismissals):

| | Dot %, overs 1-10 / 11-40 / 41-50 | Four % | Six % | Wickets per 10 overs | Caught / bowled / lbw / run out / stumped |
| --- | --- | --- | --- | --- | --- |
| Real train | 65.2 / 48.9 / 33.7 | 10.19 / 6.51 / 9.34 | 0.81 / 1.27 / 4.15 | 1.30 / 1.27 / 3.45 | 63.4 / 17.4 / 10.1 / 6.6 / 2.4 |
| Real validation | 65.8 / 48.3 / 36.7 | 11.68 / 7.16 / 9.10 | 1.45 / 1.81 / 5.27 | 1.55 / 1.46 / 3.69 | 62.7 / 19.9 / 11.4 / 4.3 / 1.6 |
| s3c-3, captain | 60.4 / 53.0 / 30.6 | 9.79 / 6.89 / 7.78 | 0.76 / 1.41 / 4.15 | 1.84 / 1.08 / 3.56 | 56.6 / 22.2 / 9.6 / 9.8 / 1.5 |
| **s4b-3, captain** | 57.9 / 54.7 / 31.2 | 10.37 / 6.60 / 7.67 | 0.75 / 1.32 / 4.07 | **1.29** / 1.38 / 3.54 | 65.7 / 16.4 / 7.2 / 9.1 / 1.3 |
| s3c-3, autopilot | 58.3 / 51.1 / 36.3 | 12.49 / 9.16 / 6.56 | 0.85 / 1.72 / 2.46 | 1.49 / 1.09 / 1.86 | 60.8 / 20.7 / 10.4 / 7.7 / 0.0 |
| s4b-3, autopilot | 55.7 / 52.9 / 37.0 | 13.05 / 8.68 / 6.27 | 0.86 / 1.58 / 2.38 | 1.04 / 1.38 / 1.87 | 70.2 / 14.8 / 7.5 / 7.1 / 0.0 |

**The stage 4 aims, on the measurement seeds (captain):** overs 1 to 10 take 1.29 wickets per 10 overs (real 1.30; s3c-3 1.84) and the overs 1 to 10 share of first-innings wickets is 0.157 (real 0.163; s3c-3 0.228, +40%), now within band; the first wicket falls at over 7.6 (real 8.0; s3c-3 6.0). The middle overs stayed in band: 5.20 an over (real 5.14). Extras per innings are within band (11.5 against 12.1; s3c-3 9.2, -24%), byes are on target (0.81) and leg-byes moved from 0.40 to 2.92 (-14% against train, +2% against validation; see B1 on the choice). Caught is now 65.7% of dismissals (real 63.4%; s3c-3 56.6%).

### B3. Every miss

- **calibrated-odi-01-s4/captain, against train** (16 of 41): `inn1.overs41to50.runRate` -5.1%; `inn2.overs1to10.runRate` -6.3%; `inn2.overs41to50.runRate` -8.8%; `inn1.wicketShare.overs11to40` +6.6%; `inn1.wicketShare.overs41to50` -6.8%; `inn1.fow3.over` -7.9%; `inn1.fow5.over` -10.4%; `all.sixPct` -7.6%; `all.boundaryPct` -5.3%; `all.noBalls.perInnings` -5.2%; `all.legByes.perInnings` -13.7%; `inn1.allOut.rate` +21.3%; `chase.350plus.success` +12.5%; `teams.inn1RunsScored.trueSd` -62.2%; `teams.inn1RunsConceded.trueSd` not measurable (real value 0 or no case); `teams.winShare.trueSd` -31.6%.
- **calibrated-odi-01-s4/captain, against validation** (21 of 41): `inn1.runs.sd` -12.3%; `inn1.overs41to50.runRate` -6.2%; `inn2.overs1to10.runRate` -13.5%; `inn2.overs41to50.runRate` -7.0%; `inn1.wicketShare.overs1to10` -13.1%; `inn1.fow1.over` +15.5%; `inn1.fow5.over` -5.5%; `all.fourPct` -11.5%; `all.sixPct` -32.5%; `all.boundaryPct` -15.9%; `all.noBalls.perInnings` -20.6%; `all.byes.perInnings` -6.1%; `inn1.allOut.rate` -21.8%; `inn2.allOut.rate` -17.9%; `chase.under200.success` -8.3%; `chase.200to249.success` -5.7%; `chase.300to349.success` -6.5%; `chase.350plus.success` not measurable (real value 0 or no case); `teams.inn1RunsScored.trueSd` -51.9%; `teams.inn1RunsConceded.trueSd` +35.8%; `teams.winShare.trueSd` +7.9%.
- **calibrated-odi-01-s4/autopilot, against train** (33 of 41): `inn1.runs.mean` +7.3%; `inn2.runs.mean` +7.8%; `inn1.runs.sd` -7.3%; `inn1.runs.p10` +14.6%; `inn1.runs.p50` +6.0%; `inn1.overs1to10.runRate` +17.8%; `inn1.overs11to40.runRate` +15.3%; `inn1.overs41to50.runRate` -20.8%; `inn2.overs1to10.runRate` +8.0%; `inn2.overs11to40.runRate` +10.6%; `inn2.overs41to50.runRate` -12.5%; `inn1.wickets.mean` -15.5%; `inn2.wickets.mean` -11.8%; `inn1.wicketShare.overs1to10` -5.1%; `inn1.wicketShare.overs11to40` +29.3%; `inn1.wicketShare.overs41to50` -34.9%; `inn1.fow1.over` +15.5%; `inn1.fow5.over` -8.9%; `inn1.fow7.over` -9.0%; `all.fourPct` +16.4%; `all.sixPct` -7.9%; `all.boundaryPct` +12.2%; `all.byes.perInnings` -8.4%; `all.legByes.perInnings` -13.3%; `inn1.allOut.rate` -31.2%; `inn2.allOut.rate` -50.5%; `chase.200to249.success` +12.4%; `chase.250to299.success` +24.8%; `chase.300to349.success` +5.2%; `chase.350plus.success` -26.9%; `teams.inn1RunsScored.trueSd` -70.0%; `teams.inn1RunsConceded.trueSd` not measurable (real value 0 or no case); `teams.winShare.trueSd` -15.2%.
- **calibrated-odi-01-s4/autopilot, against validation** (30 of 41): `inn1.runs.mean` +6.5%; `inn2.runs.mean` +13.9%; `inn1.runs.sd` -22.4%; `inn1.runs.p10` +24.5%; `inn1.runs.p50` +6.0%; `inn1.overs1to10.runRate` +8.4%; `inn1.overs11to40.runRate` +9.6%; `inn1.overs41to50.runRate` -21.8%; `inn2.overs11to40.runRate` +7.2%; `inn2.overs41to50.runRate` -10.8%; `inn1.wickets.mean` -21.1%; `inn2.wickets.mean` -13.8%; `inn1.wicketShare.overs1to10` -14.4%; `inn1.wicketShare.overs11to40` +23.6%; `inn1.wicketShare.overs41to50` -27.1%; `inn1.fow1.over` +39.7%; `inn1.fow3.over` +9.6%; `all.fourPct` +8.2%; `all.sixPct` -32.7%; `all.noBalls.perInnings` -19.6%; `all.byes.perInnings` -13.7%; `inn1.allOut.rate` -55.6%; `inn2.allOut.rate` -57.8%; `chase.under200.success` -5.8%; `chase.200to249.success` +9.3%; `chase.250to299.success` +17.5%; `chase.350plus.success` not measurable (real value 0 or no case); `teams.inn1RunsScored.trueSd` -61.9%; `teams.inn1RunsConceded.trueSd` +19.8%; `teams.winShare.trueSd` +33.8%.

**Why they miss, and what would close them** (captain unless stated):

| Miss | Why | What would close it |
| --- | --- | --- |
| Leg-byes (-14% against train; +2% against validation) | The 4a choice rule picked s4a-1 by validation J_s4: validation leg-byes are 2.86, and the on-target s4a-3 also adds powerplay runs. Registered rule, followed as written | Accept (the value sits between the two splits), or a later fit that weights the periods; s4a-3's value (+24,400) is on record if the owner prefers train |
| Fall of the third and fifth wicket (-8%, -10%), first-innings all-out rate (+21% train, -22% validation), middle and death wicket shares (+7%, -7%) | With early wickets fixed, the middle overs now take 1.38 wickets per 10 overs against 1.27: the catch term cM reached its target on the fitting seeds (1.33) but runs a little high on the measurement seeds, so wickets 3 to 5 fall a few overs early and more first innings are bowled out | A small cM step down (about -400 bp) in a later fit; the all-out rate lies between the train (0.33) and validation (0.50) values |
| Death-overs run rate, first innings (7.40, -5.1%) | Fewer batters left for the death overs (see above); the death phase's run values were frozen in stage 4 | Follows the cM fix; or a death-overs run-value step |
| Six % (-8% train) and boundary % (-5%) | The middle-overs aerial step (aM) aimed at middle six % on the fitting seeds; overall six % is pulled down by death-overs sixes (4.07 against 4.15) and overs 1 to 10 (0.75 against 0.81) | Mostly the death phase above; within the real interval for the middle overs |
| Overs 1 to 10 dot % (57.9 against 65.2; not a headline metric, but in J) | Removing bowled and lbw chances after a miss or pad turns those balls into survivals, and the leg-bye term turns some pads into runs. The miss and pad intercept that set the powerplay dot rate (stage 1) was frozen in stage 4 | A powerplay miss and pad intercept step (stage 1's rule) together with E, in a later fit. The powerplay run rate is +4.5%, inside the band |
| No-balls (-5.2% train, -21% validation) | Sampling: 0.540 against 0.569, inside the real interval (0.512 to 0.646); validation no-balls are higher | None needed; report with interval |
| Second-innings run rate, overs 1 to 10 (-6%) and 41 to 50 (-9%) | The one-day captain's chase policy, as in stage 3: first-innings phase rates are in band | A one-day captain review, as C3 to C7 did for T20 |
| Chases of 350 and over (+12.5%) | Real band sample is small (42 chases, interval 0.03 to 0.22); game 0.134 is inside it | Report with interval at release (owner decision 1) |
| Team spread (runs scored SD 9.7 against 25.6; win share SD 0.110 against 0.161); runs conceded SD not measurable against train | The fictional clubs are near-equal by construction (stage 3, Part B4) | World generation, a later release (B3; stage 3 proposal). Not redone here |
| Validation only: four % (-12%), six % (-33%), boundary % (-16%), first wicket later than validation (+16%), overs 1 to 10 wicket share (-13%), first-innings SD (-12%), all-out rates (-22%, -18%), some chase bands | Real one-day scoring and wicket-taking rose after 2022 (B4). The fit uses train only, as registered | Known validation drift; an owner choice for a later fit statement (B4) |
| **Autopilot:** first-innings totals +7.3%, overs 1 to 10 +18%, 11 to 40 +15%, 41 to 50 -21%, wickets -16%, all-out rates -31% and -51%, middle wicket share +29% | The fixture autopilot holds aggression at 2 all innings: it scores fast early and slowly late, and is rarely bowled out. Removing early wickets (overs 1 to 10: 1.04 per 10 overs for the autopilot) leaves it more batters for its fast middle overs. Its totals fell from +10.0% (s3c-3) to +7.3% only because stage 4 trimmed middle-overs run values | A separate, versioned one-day autopilot change with a phase policy, in its own pull request (owner decision 3, 1 December). Not part of this stage |

### B4. Validation drift (A8; report only)

Real first innings by calendar year, train and validation splits only (`d1-stage4-drift.json`):

| Year | Matches | Runs | Run rate, overs 1-10 / 11-40 / 41-50 | Wkts / 10 overs, overs 1-10 | Four % (all) | Six % (all) |
| --- | ---: | ---: | --- | ---: | ---: | ---: |
| 2015 | 47 | 260.6 | 4.57 / 4.95 / 7.82 | 1.27 | 7.56 | 1.47 |
| 2016 | 78 | 273.3 | 5.08 / 5.22 / 7.69 | 1.26 | 7.86 | 1.68 |
| 2017 | 97 | 271.4 | 5.00 / 5.14 / 7.98 | 1.18 | 8.26 | 1.54 |
| 2018 | 83 | 255.5 | 4.69 / 5.03 / 7.24 | 1.41 | 7.52 | 1.70 |
| 2019 | 100 | 279.8 | 4.87 / 5.38 / 8.20 | 1.15 | 8.49 | 1.77 |
| 2020 | 34 | 279.9 | 4.78 / 5.24 / 7.88 | 1.44 | 8.45 | 1.69 |
| 2021 | 42 | 251.7 | 4.69 / 4.79 / 8.10 | 1.44 | 7.57 | 1.62 |
| 2022 | 68 | 247.0 | 4.38 / 5.11 / 7.43 | 1.50 | 7.84 | 1.79 |
| 2023 | 112 | 275.1 | 5.30 / 5.52 / 8.08 | 1.51 | 8.80 | 2.27 |
| 2024 | 41 | 246.1 | 4.94 / 5.03 / 7.26 | 1.65 | 7.91 | 2.31 |

**Read plainly.** Six % sat between 1.5% and 1.8% from 2015 to 2022 and jumped to 2.27% in 2023 and 2.31% in 2024; powerplay wickets per 10 overs ranged from 1.15 to 1.44 in 2015 to 2021 and from 1.50 to 1.65 in 2022 to 2024. Run rates and totals vary by year without a clean trend (2023 is high, 2024 low: the 2023 World Cup in India sits in the validation split). This is why stage 4's validation misses are mostly six %, four % and boundary %, and why validation prefers more early wickets. It is reported as a **known validation drift**. The fit stays on train only, as registered; whether a later fit should use the whole 2015 to 2024 period or weight recent years is an owner choice.

## Part C: verification

Linux container, Node 22, `NODE_OPTIONS=--max-old-space-size=4096`, worktree on branch `stage-d/odi-calibration-stage4`. See the pull request description for the final head.

| Check | Command | Revision | Result |
| --- | --- | --- | --- |
| Build | `npx tsc -b` | `c147b23` (base, before any change) | PASS (exit 0) |
| Typecheck | `npm run typecheck` | `78454a4` (stage 4 code) | PASS (exit 0) |
| Stage-d tests | `npx vitest run --maxWorkers=2 tests/unit/stage-d-odi-stage4.test.ts tests/unit/stage-d-odi-stage3.test.ts tests/unit/stage-d-odi-research-generator.test.ts tests/unit/stage-d-odi-metrics.test.ts` | `78454a4`, before any stage 4 run | PASS (exit 0; 4 files, 26 tests) |
| Harness identity | in the tests above: no components = synthetic-alpha-01 ball for ball; calibrated-t20-03 components = the real generator; `missRunsBp` zero = s3c-3 ball for ball; s3c-3 rebuilds to its committed components SHA-256 | `78454a4` | PASS |
| Build | `npx tsc -b` | `af11166` code plus these documents and `d1-stage4-analysis.json` | PASS (exit 0) |
| Typecheck | `npm run typecheck` | same | PASS (exit 0) |
| Lint | `npm run lint` | same | PASS (exit 0) |
| Stage-d tests | the vitest command above | same | PASS (exit 0; 4 files, 26 tests) |
| Vectors | `npm run vectors:check` | same | PASS (exit 0): 24 random-address and 8 state-hash vectors |
| Scope | `git diff c147b23 --name-only`, any path outside `docs/pavilion/stage-d/`, `scripts/stage-d/`, `tests/unit/stage-d-*` | same, and again on the final head (pull request description) | PASS: none. No game, engine, generator, pack, registry, schema, fixture or persisted-format file changed |
| Holdout | no step reads it; `d1-drift.ts` refuses any record dated 2025 or later (unit test) | all | PASS (not read) |
| Python extract tests | `python3 -m unittest discover -s tests -p test_d1_real_extract.py` | not touched | NOT RUN (no Python file changed) |
| Full unit suite, `verify:09:core`, browser suites | | | NOT RUN: no file they cover changed (research only) |

**Attribution.** Real targets contain information from Cricsheet (https://cricsheet.org/), made available under the Open Data Commons Attribution License (ODC-By) 1.0, https://cricsheet.org/licensing/. Only derived aggregates and match identifiers are in this repository; no raw Cricsheet file is committed.

## Part D: reproduce

```bash
D=/home/user/lcx-data/d1 F=docs/pavilion/stage-d/fit G=/home/user/lcx-data/d1/game
# stage 4 fit (each stage runs to its registered stop rule and choice)
bash scripts/stage-d/d1-stage4-run.sh 4a $F/s3c-3-params.json $D/s3/s3c-3/records.json
bash scripts/stage-d/d1-stage4-run.sh 4b $F/s4a-1-params.json $D/s4/s4a-1/records.json
# measurement
bash scripts/stage-d/d1-run-game.sh $G/s4-captain 2000 0 --model=$F/s4b-3-pack.json
bash scripts/stage-d/d1-run-game.sh $G/s4-autopilot 2000 0 --model=$F/s4b-3-pack.json --driver=autopilot
# analysis and drift
node --import tsx scripts/stage-d/d1-analyse.ts --real-train $D/real-train.json --real-validation $D/real-validation.json \
  --game calibrated-odi-01-s3/captain=$G/s3-captain/records.json --game calibrated-odi-01-s4/captain=$G/s4-captain/records.json \
  --game calibrated-odi-01-s3/autopilot=$G/s3-autopilot/records.json --game calibrated-odi-01-s4/autopilot=$G/s4-autopilot/records.json \
  --bootstrap=200 --out docs/pavilion/stage-d/d1-stage4-analysis.json
node --import tsx scripts/stage-d/d1-drift.ts $D/real-train.json $D/real-validation.json docs/pavilion/stage-d/d1-stage4-drift.json
```
