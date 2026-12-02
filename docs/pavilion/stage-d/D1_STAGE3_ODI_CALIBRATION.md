# Stage D slice D1, stage 3: the one-day model, pre-registered fit (research only)

**Status: research only.** Nothing here changes the game. `synthetic-alpha-01`, the one-day engine, the generator, the probability packs, the model registry, every default, every persisted format and all game behaviour stay unchanged. Every candidate is research data under `docs/pavilion/stage-d/fit/` and is never registered. The one-day holdout (2025-01-01 onward, 126 matches) is not read.

**Authority.** Owner decisions of 2 December 2026 (PR #228, `docs/decisions/OWNER_DECISIONS_2026-12-02.md`):
- B1: the D1 cohort stands (men's ODIs between the 12 full members, from 5 July 2015);
- B2: a pre-registered stage 3 fit may go ahead: the overs 1 to 10 bowled and lbw term by bisection, then one-day run values, then a legality component for extras;
- B3: the spread of team strength should aim at real full members;
- B4: the holdout is read once, at release, never during calibration.

**Base.** Branch `stage-d/odi-calibration-stage3` from `main` at `e8b7404`. Start point: `calibrated-odi-01` candidate c3 (`fit/c3-pack.json`, components SHA-256 `a5df94e5743460d6d8088516e6146c2b97e351d57b04509d959b1121bd87ae17`), the D1 choice ([D1_ODI_CALIBRATION.md](D1_ODI_CALIBRATION.md), sections 4 and 5).

## Part A: registration (committed before any stage 3 candidate is run)

### A1. What stays fixed

- **Data.** The D1 archive (`odis_json.zip`, SHA-256 `9a508b6fbc1f777d8bebee531273496a17323a2079392cb38cade7342313a70e`, held outside the repository), the D1 cohort and the D1 splits (`d1-splits.json`). Train (2015-07-05 to 2022-12-31, 549 matches) for every fitting step; validation (2023-01-01 to 2024-12-31, 153 matches) only for the choice and the report; holdout not read.
- **Harness.** The D1 harness (`scripts/stage-d/d1-odi-game.ts` with `odi-research-generator.ts`), which plays the real one-day engine and commits each research delivery through the engine's own `applyODIFixtureResolution`. Its identity tests (no components reproduce `synthetic-alpha-01` ball for ball; calibrated-t20-03's components reproduce the real generator) must pass before any run.
- **Fitting sample.** 400 matches per candidate, corpus repeats 20 to 23, the one-day tactical captain on both sides, as in D1. Every candidate uses the same seeds (common random numbers).
- **Everything else in c3.** A stage changes only the values it names below; all other c3 values are held.

### A2. The new terms and their representation

Every new term is an integer coefficient in basis points on a feature of 10,000 bp, added to the term list of an existing probability category. The probability service normalises those categories exactly as it does today: integer weights, BigInt arithmetic and the frozen `EXP_LUT`. So each term can later become a value in a versioned pack, with no new arithmetic and no change to the probability service.

| Stage | Term | Where it acts | Values |
| --- | --- | --- | --- |
| 3a | `dismissalPhaseBp.ODI_EARLY` (bowled and lbw tied) | the bowled or lbw category after a miss or pad, overs 1 to 10 | 1 (MIDDLE and LATE stay 0). This is the existing slot that calibrated-t20-02 uses for T20 phases and that D1 stage 2 used. |
| 3b | `runsPhaseBp[phase].GROUND["4"]` (g4) | the "4" run category of a ground shot, by phase | 3 |
| 3b | `runsPhaseBp[phase].GROUND["1"]` (g1) | the "1" run category of a ground shot, by phase | 3 |
| 3b | AERIAL contact intercept (stage 1's term) | continues to move, by stage 1's rule | 3 |
| 3c | `legalityBp.WIDE` (W) | the WIDE legality category, all phases | 1 |
| 3c | `legalityBp.NO_BALL` (N) | the NO_BALL legality category, all phases | 1 |

`runsPhaseBp` and `legalityBp` are new optional keys of the research delivery component. When they are absent the research generator behaves exactly as before (checked by unit tests).

### A3. Order of fitting

3a, then 3b from 3a's choice, then 3c from 3b's choice. Each stage starts from the previous stage's choice, even when that choice is the stage's own starting point. The stage 3 candidate is 3c's choice.

### A4. Objectives

- **J** is D1's objective unchanged (`d1-fit.ts` `OBJECTIVE_TERMS`: first-innings run rate, wickets per 10 overs, dot %, four % and six % in each phase; first-innings runs and wickets; second-innings runs).
- **J_x** (stage 3c only) = J + ((wides per innings - real) / 0.3)^2 + ((no-balls per innings - real) / 0.1)^2.
- **Fit J** against the train split; **validation J** against the validation split, both on the same fitting records.

### A5. Stage 3a: the overs 1 to 10 bowled and lbw term, by bisection

- **Target** T = the train split's first-innings wickets per 10 overs in overs 1 to 10: **1.303**. c3 gives 3.443 on the fitting seeds (D1 records reused, not rerun).
- **Bounds.** x in [-30,000, 0]. The upper end 0 is c3 itself. The lower end is run first as candidate **s3a-0** (x = -30,000) to check the bracket. If s3a-0 still gives more than T wickets, the bracket has failed: stage 3a stops and the choice rule runs over c3 and s3a-0.
- **Bracket.** A = the smallest x among evaluated points with wickets above T (starts at 0); B = the largest x among evaluated points with wickets at or below T (starts at -30,000). If sampling noise makes B at least A, stage 3a stops ("non-monotone").
- **Next point.** x = (A + B) / 2, rounded to the nearest 100 (`Math.round(x / 100) * 100`). Candidates s3a-1, s3a-2 and so on.
- **Stop rule.** Stop after a candidate whose wickets are within ±2.5% of T, or when A - B is at most 1,000 bp, or after 7 midpoints (s3a-7), whichever comes first.
- **Choice.** Over c3 and every 3a candidate: eligible when fit J is at most 1.5 times the smallest fit J; chosen: the eligible candidate with the smallest validation J (ties: smaller fit J). This is D1's rule.

### A6. Stage 3b: one-day run values

- **Start** at 3a's choice. Frozen: miss and pad, edge, catch-chance, top-aggression and hit-wicket terms, and the 3a term.
- **Targets**, first innings, train split, each phase: four % (10.19, 6.52, 9.34), non-boundary runs per legal ball NB = run rate / 6 - (4 x four % + 6 x six %) / 100 (0.342, 0.519, 0.676) and six % (0.81, 1.27, 4.15).
- **Rule** for each phase (the next candidate from the last):
  - g4 += 10,000 x (ln real four % - ln game four %) / s, default slope s = 0.8;
  - g1 += 10,000 x (ln real NB - ln game NB) / s, default slope s = 0.5;
  - aerial += stage 1's step (10,000 x (ln real six % - ln game six %) / s, default 0.8).
  - Slope s: the secant of the last two candidates in the 3b history (the start included) that differ in that value, when it is positive; otherwise the default.
  - Bounds: g4 and g1 within ±20,000; aerial within ±30,000. Each value rounded to 100.
- **Candidates** s3b-1 to s3b-5 at most. Stop early when all nine targets (four %, NB and six % in each phase) are within ±2.5% of train, or when a step changes no value.
- **Choice.** D1's rule (A5) with J, over 3b's start and every 3b candidate.

### A7. Stage 3c: a one-day legality component for extras

- **Start** at 3b's choice. Everything else frozen.
- **Targets**, train split, both innings: wides 7.329 runs per innings, no-balls 0.569 runs per innings.
- **Rule:** W += 10,000 x ln(real wides / game wides) / s and N += 10,000 x ln(real no-balls / game no-balls) / s; slope s the positive secant over the 3c history, otherwise 1.0 (wides and no-balls are rare outcomes, so a logit step is close to a log step). Bounds ±30,000; rounded to 100.
- **Candidates** s3c-1 to s3c-3 at most. Stop early when both are within ±2.5% of train, or a step changes no value.
- **Choice.** D1's rule with J_x, over 3c's start and every 3c candidate.

### A8. Measurement after the choice

Run only after the 3c choice is fixed and committed:
- the stage 3 candidate with the captain on both sides, **2,000 matches** (repeats 0 to 19);
- the stage 3 candidate with the fixture autopilot, **2,000 matches** (repeats 0 to 19);
- references: D1's `synthetic-alpha-01` and c3 records (captain 2,000; autopilot 1,000), reused.

**Metric set.** Every D1 headline metric (41: `HEADLINE_METRICS` in `odi-metrics.ts`) against train and validation, each with the ±5% verdict (|game / real - 1| at most 5%) and the real split's match-bootstrap 95% interval (200 replicates, both splits); the first-innings ball mix by phase; the dismissal mix. Every metric outside ±5% is listed, for both drivers and both splits.

### A9. Team spread (B3): analysis and proposal only

- Measure the spread across teams (D1's method-of-moments true SD of first-innings runs scored and conceded, and of win share) for the real train and validation splits and for the game arms.
- One exploratory experiment, which is not a fit and does not feed any choice: the stage 3 candidate with the captain, 1,000 matches each (repeats 0 to 9), with a fixed club strength offset added in memory to every ODI batting and bowling rating of each club's eleven: offset = round(k x q) rating points, q the club's fixed normal quantile (eight quantiles at (i - 0.5) / 8, assigned to team-01 to team-08 in the fixed order 5, 2, 7, 4, 1, 8, 3, 6), for k = 4 and k = 8. The world file is not changed; the offset exists only inside the research harness. The result is used only to size a world-generation proposal for a later release.

### A10. Stop conditions

- Any harness error (`RECORD_MISMATCH`, `NO_PROGRESS`, an identity test failure) stops the fit until it is explained.
- A stage stops by its own rule (A5 to A7). The step limits are hard limits: no further candidate is run after a limit, whatever the result.
- No step reads the holdout. Nothing measured on repeats 0 to 19 feeds a fitting step or a choice.
- Any departure from this registration is reported as a deviation, with its reason, next to the results.

## Part B: results

Not yet run. Results follow in later commits.
