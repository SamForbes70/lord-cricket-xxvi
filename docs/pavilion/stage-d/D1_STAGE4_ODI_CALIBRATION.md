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
