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

Everything below was run after the Part A registration (commit `90b0d21`) and the code commit (`16707ab`), on the fitting seeds for the fit and on the measurement seeds only after the 3c choice was committed (`0b6ff87`). The holdout was not read. Record files stay in `/home/user/lcx-data/d1/` (outside the repository); every candidate's parameters, pack and step output are in `fit/` (`s3a-*`, `s3b-*`, `s3c-*`, `fit/s3-steps/`, choices `fit/s3a-choice.json`, `fit/s3b-choice.json`, `fit/s3c-choice.json`, summary `fit/s3-candidates.json`). All metric values: `d1-stage3-analysis.json`.

### B1. The fit, stage by stage (fitting seeds, 400 matches each, captain on both sides)

Real train targets: overs 1 to 10 wickets per 10 overs 1.30; first-innings runs 266.0; run rate by phase 4.79 / 5.14 / 7.80; four % 10.19 / 6.52 / 9.34; wides 7.33 and no-balls 0.57 runs per innings.

| Cand. | New values (bp) | Wkts / 10 overs, overs 1 to 10 | 1st inns runs | Run rate by phase | Four % by phase | Wides / no-balls | Fit J | Validation J | Eligible |
| --- | --- | ---: | ---: | --- | --- | --- | ---: | ---: | --- |
| c3 (start) | none | 3.44 | 230.4 | 4.09 / 5.06 / 7.62 | 7.72 / 5.39 / 8.84 | 2.73 / 1.06 | 1,097 | 981 | no |
| s3a-0 | bowled, lbw -30,000 | 0.42 | 327.6 | 4.55 / 6.79 / 8.59 | 9.12 / 8.45 / 10.15 | 3.19 / 1.27 | 1,233 | 1,214 | no |
| s3a-1 | -15,000 | 1.01 | 310.3 | 4.50 / 6.48 / 8.33 | 9.01 / 7.81 / 9.46 | 3.13 / 1.23 | 738 | 675 | no |
| **s3a-2** | **-7,500** | 1.89 | 284.3 | 4.37 / 5.96 / 8.05 | 8.57 / 6.79 / 9.10 | 3.03 / 1.20 | **404** | **320** | **yes, chosen** |
| s3a-3 | -11,200 | 1.40 | 299.4 | 4.43 / 6.26 / 8.21 | 8.73 / 7.37 / 9.40 | 3.10 / 1.21 | 542 | 473 | yes |
| s3a-4 | -13,100 | 1.19 | 305.1 | 4.46 / 6.38 / 8.28 | 8.88 / 7.62 / 9.41 | 3.10 / 1.22 | 644 | 572 | no |
| s3a-5 | -12,100 | 1.30 | 301.8 | 4.44 / 6.32 / 8.23 | 8.79 / 7.47 / 9.34 | 3.10 / 1.21 | 586 | 516 | yes |
| s3b-1 | g4 2,200 / -500 / 300; g1 600 / -2,800 / 1,500; aerial -8,800 / -2,500 / -4,300 | 1.88 | 285.4 | 4.62 / 5.79 / 7.81 | 9.82 / 7.86 / 9.41 | 3.14 / 1.21 | 208 | 241 | no |
| s3b-2 | g4 2,800 / -2,800 / 200; g1 1,400 / -12,600 / 6,400; aerial -8,700 / -2,000 / -7,200 | 1.88 | 277.3 | 4.68 / 5.63 / 7.29 | 9.99 / 9.06 / 7.87 | 3.10 / 1.23 | 213 | 335 | no |
| s3b-3 | g4 3,500 / -6,900 / 300; g1 3,300 / -10,100 / 7,100; aerial -8,600 / -1,700 / -6,100 | 1.87 | 263.8 | 4.68 / 5.18 / 7.38 | 9.78 / 6.29 / 7.80 | 3.15 / 1.23 | 135 | 268 | yes |
| **s3b-4** | **g4 4,000 / -6,500 / 2,600; g1 3,500 / -11,200 / 8,800; aerial -8,400 / -1,900 / -5,900** | 1.87 | 267.1 | 4.73 / 5.22 / 7.51 | 9.97 / 6.67 / 8.11 | 3.12 / 1.24 | **136** | **254** | **yes, chosen** |
| s3b-5 | g4 4,600 / -6,700 / 10,900; g1 5,400 / -12,000 / 9,300; aerial -8,300 / -2,600 / -6,000 | 1.89 | 272.8 | 4.69 / 5.18 / 8.30 | 9.54 / 6.78 / 12.15 | 3.13 / 1.24 | 226 | 380 | no |
| s3c-1 | wide 8,500, no-ball -7,800 | 1.88 | 270.4 | 4.79 / 5.30 / 7.62 | 9.95 / 6.71 / 8.21 | 7.18 / 0.59 | 131 (J_x) | 244 | yes |
| s3c-2 | wide 8,700, no-ball -8,200 | 1.88 | 270.1 | 4.79 / 5.30 / 7.61 | 9.94 / 6.73 / 8.19 | 7.32 / 0.55 | 132 | 244 | yes |
| **s3c-3** | **wide 8,700, no-ball -8,000** | 1.88 | 270.2 | 4.79 / 5.30 / 7.61 | 9.94 / 6.73 / 8.19 | 7.32 / 0.56 | **132** | **244** | **yes, chosen** |

(Stage 3c rows show J_x; s3b-4 as the 3c start has J_x 377 and validation J_x 496, so it was not eligible there.)

**What happened, read plainly.**
- **3a.** The bracket held (0.42 wickets per 10 overs at -30,000, 3.44 at 0). Five midpoints later s3a-5 (-12,100) gave 1.30, within ±2.5% of the target, and the bisection stopped there by rule. The choice rule then picked **s3a-2 (-7,500, 1.89 wickets)**, not s3a-5: once the early wickets go, batters reach the middle overs with wickets in hand and the captain scores at 6.3 an over there (real 5.14), and J weighs that more than the last 0.6 of an early wicket. The rule was followed as written.
- **3b.** The run values brought the middle overs back (5.96 to 5.22 an over) and lifted powerplay fours (8.57% to 9.97%), with the first-innings total at 267. It reached the five-candidate limit without all nine targets inside ±2.5%; the rule picked **s3b-4**. The step overshot once in the death overs (s3b-5: four % 12.2), which the choice rule excluded.
- **3c.** The legality component landed both extras targets at the first step (wides 7.18, no-balls 0.59 against 7.33 and 0.57) and stopped within tolerance after s3c-3. It barely moves anything else.
- **The stage 3 candidate is s3c-3**, components SHA-256 `45bd46ae9a63dfba66c17b90d43b5e689b0a4c6d4b66459c45864d0558b29e86` (`fit/s3c-3-pack.json`, `registered: false`). Its fitted values on top of c3: bowled and lbw term overs 1 to 10 -7,500; ground "4" +4,000 / -6,500 / +2,600; ground "1" +3,500 / -11,200 / +8,800; aerial intercept -8,400 / -1,900 / -5,900 (was -7,900 / 3,600 / -100 in c3); wide +8,700; no-ball -8,000. Every value is an integer bp coefficient on a 10,000 bp feature, normalised through BigInt arithmetic and `EXP_LUT`.

**Deviations from Part A.**
1. **A9, team-spread offset.** Registered as an offset to "every ODI batting and bowling rating of each club's eleven" in memory. The engine refuses any set-up it did not verify itself, so a modified copy of the set-up cannot be played (`LC_ODI_INVALID_FROZEN_SETUP`; the first two spread runs failed at once and wrote no records). The offset was therefore applied to the generator request of every research delivery instead (striker's six batting ratings, bowler's control, movement and variation). The deliveries see exactly the registered offsets; the one difference is that the captain's choices still read the unchanged ratings. Commit `8838aa1`, with a test that plays a whole match with the offset.
2. None other. The step limits and stop rules ran mechanically (`scripts/stage-d/d1-stage3-run.sh`).

### B2. Measurement (repeats 0 to 19; captain and autopilot, 2,000 matches each)

"**in**" marks a gap within ±5%. Real intervals: match bootstrap, 200 replicates, 95% (P2.5 to P97.5) of each split.

| Metric | Real train (95%) | Real validation (95%) | calibrated-odi-01-s3/captain: value, vs train, vs validation | calibrated-odi-01-s3/autopilot: value, vs train, vs validation |
| --- | --- | --- | --- | --- |
| `inn1.runs.mean` | 265.96 (259.96 to 272.29) | 267.91 (254.00 to 282.09) | 269.08; +1.2% **in**; +0.4% **in** | 292.48; +10.0%; +9.2% |
| `inn2.runs.mean` | 233.63 (228.18 to 239.24) | 221.06 (207.86 to 230.88) | 237.17; +1.5% **in**; +7.3% | 259.15; +10.9%; +17.2% |
| `inn1.runs.sd` | 66.00 (61.80 to 70.60) | 78.85 (70.79 to 86.92) | 71.36; +8.1%; -9.5% | 62.91; -4.7% **in**; -20.2% |
| `inn1.runs.p10` | 178.80 (162.00 to 189.01) | 164.60 (116.49 to 191.04) | 171.00; -4.4% **in**; +3.9% **in** | 210.00; +17.4%; +27.6% |
| `inn1.runs.p50` | 273.00 (268.00 to 279.00) | 273.00 (257.98 to 286.01) | 274.00; +0.4% **in**; +0.4% **in** | 297.00; +8.8%; +8.8% |
| `inn1.runs.p90` | 344.60 (337.00 to 355.00) | 365.20 (348.10 to 388.00) | 358.00; +3.9% **in**; -2.0% **in** | 370.00; +7.4%; +1.3% **in** |
| `inn1.overs1to10.runRate` | 4.79 (4.70 to 4.90) | 5.21 (4.97 to 5.45) | 4.74; -0.9% **in**; -8.9% | 5.39; +12.5%; +3.4% **in** |
| `inn1.overs11to40.runRate` | 5.14 (5.05 to 5.23) | 5.40 (5.23 to 5.58) | 5.34; +3.9% **in**; -1.2% **in** | 6.12; +19.1%; +13.2% |
| `inn1.overs41to50.runRate` | 7.80 (7.62 to 8.03) | 7.89 (7.38 to 8.32) | 7.48; -4.0% **in**; -5.2% | 6.29; -19.3%; -20.3% |
| `inn2.overs1to10.runRate` | 5.19 (5.03 to 5.35) | 5.62 (5.30 to 5.89) | 4.63; -10.8%; -17.6% | 5.34; +2.9% **in**; -5.0% |
| `inn2.overs11to40.runRate` | 5.37 (5.28 to 5.46) | 5.54 (5.33 to 5.73) | 5.73; +6.6%; +3.4% **in** | 6.14; +14.2%; +10.7% |
| `inn2.overs41to50.runRate` | 6.91 (6.70 to 7.14) | 6.78 (6.14 to 7.39) | 6.41; -7.3%; -5.5% | 6.11; -11.6%; -9.9% |
| `inn1.wickets.mean` | 8.00 (7.83 to 8.16) | 8.57 (8.24 to 8.82) | 8.04; +0.5% **in**; -6.1% | 6.40; -20.1%; -25.3% |
| `inn2.wickets.mean` | 6.67 (6.35 to 6.93) | 6.82 (6.21 to 7.42) | 6.37; -4.5% **in**; -6.7% | 5.60; -16.0%; -17.9% |
| `inn1.wicketShare.overs1to10` | 0.163 (0.151 to 0.173) | 0.181 (0.159 to 0.200) | 0.228; +40.2%; +26.4% | 0.232; +42.6%; +28.5% |
| `inn1.wicketShare.overs11to40` | 0.468 (0.451 to 0.486) | 0.490 (0.456 to 0.530) | 0.401; -14.3%; -18.1% | 0.505; +7.9%; +3.1% **in** |
| `inn1.wicketShare.overs41to50` | 0.369 (0.349 to 0.388) | 0.330 (0.289 to 0.362) | 0.371; +0.4% **in**; +12.4% | 0.263; -28.8%; -20.3% |
| `inn1.fow1.over` | 7.96 (7.21 to 8.69) | 6.58 (5.52 to 7.52) | 5.97; -25.0%; -9.4% | 7.52; -5.6%; +14.2% |
| `inn1.fow3.over` | 23.58 (22.61 to 24.60) | 21.43 (19.65 to 23.19) | 20.14; -14.6%; -6.0% | 22.60; -4.1% **in**; +5.5% |
| `inn1.fow5.over` | 35.67 (34.77 to 36.52) | 33.80 (31.94 to 35.36) | 31.79; -10.8%; -5.9% | 32.84; -7.9%; -2.9% **in** |
| `inn1.fow7.over` | 41.85 (41.08 to 42.77) | 39.84 (37.73 to 41.36) | 40.37; -3.5% **in**; +1.4% **in** | 38.20; -8.7%; -4.1% **in** |
| `all.dotPct` | 50.27 (49.58 to 50.79) | 51.20 (50.25 to 52.28) | 50.86; +1.2% **in**; -0.7% **in** | 50.44; +0.3% **in**; -1.5% **in** |
| `all.fourPct` | 7.99 (7.82 to 8.15) | 8.59 (8.29 to 8.86) | 7.73; -3.2% **in**; -10.0% | 9.46; +18.4%; +10.2% |
| `all.sixPct` | 1.67 (1.58 to 1.76) | 2.28 (2.05 to 2.56) | 1.66; -0.3% **in**; -27.2% | 1.64; -1.4% **in**; -28.0% |
| `all.boundaryPct` | 9.66 (9.42 to 9.87) | 10.87 (10.41 to 11.31) | 9.39; -2.7% **in**; -13.6% | 11.11; +15.0%; +2.1% **in** |
| `all.extras.perInnings` | 12.09 (11.68 to 12.43) | 11.88 (10.92 to 12.61) | 9.22; -23.7%; -22.4% | 9.27; -23.3%; -22.0% |
| `all.wides.perInnings` | 7.33 (7.05 to 7.59) | 7.47 (6.81 to 8.05) | 7.30; -0.4% **in**; -2.4% **in** | 7.40; +1.0% **in**; -1.0% **in** |
| `all.noBalls.perInnings` | 0.569 (0.512 to 0.646) | 0.679 (0.531 to 0.811) | 0.545; -4.2% **in**; -19.7% | 0.554; -2.6% **in**; -18.4% |
| `all.byes.perInnings` | 0.812 (0.735 to 0.917) | 0.861 (0.654 to 1.07) | 0.973; +19.8%; +12.9% | 0.912; +12.4%; +6.0% |
| `all.legByes.perInnings` | 3.38 (3.21 to 3.56) | 2.86 (2.55 to 3.20) | 0.401; -88.1%; -86.0% | 0.403; -88.1%; -85.9% |
| `inn1.allOut.rate` | 0.325 (0.281 to 0.369) | 0.504 (0.422 to 0.579) | 0.350; +7.8%; -30.5% | 0.172; -47.2%; -66.0% |
| `inn2.allOut.rate` | 0.356 (0.311 to 0.398) | 0.418 (0.345 to 0.512) | 0.323; -9.5%; -22.9% | 0.146; -59.0%; -65.1% |
| `chase.success` | 0.522 (0.476 to 0.574) | 0.520 (0.434 to 0.602) | 0.537; +3.0% **in**; +3.3% **in** | 0.500; -4.1% **in**; -3.9% **in** |
| `chase.under200.success` | 0.947 (0.887 to 0.988) | 1.00 (1.00 to 1.00) | 0.929; -1.9% **in**; -7.1% | 0.911; -3.7% **in**; -8.9% |
| `chase.200to249.success` | 0.750 (0.655 to 0.839) | 0.771 (0.629 to 0.896) | 0.744; -0.8% **in**; -3.5% **in** | 0.840; +12.0%; +9.0% |
| `chase.250to299.success` | 0.457 (0.375 to 0.535) | 0.485 (0.321 to 0.667) | 0.517; +13.2%; +6.6% | 0.614; +34.5%; +26.7% |
| `chase.300to349.success` | 0.295 (0.217 to 0.374) | 0.320 (0.095 to 0.500) | 0.332; +12.2%; +3.6% **in** | 0.358; +21.1%; +11.8% |
| `chase.350plus.success` | 0.119 (0.027 to 0.222) | 0.000 (0.000 to 0.000) | 0.163; +36.8%; n/a | 0.116; -2.8% **in**; n/a |
| `teams.inn1RunsScored.trueSd` | 25.57 (20.47 to 32.99) | 20.10 (10.47 to 47.85) | 10.61; -58.5%; -47.2% | 8.66; -66.2%; -56.9% |
| `teams.inn1RunsConceded.trueSd` | 0.000 (0.000 to 17.75) | 21.13 (0.000 to 47.28) | 29.96; n/a; +41.8% | 27.95; n/a; +32.2% |
| `teams.winShare.trueSd` | 0.161 (0.139 to 0.209) | 0.102 (0.055 to 0.211) | 0.111; -31.1%; +8.7% | 0.149; -7.3%; +46.1% |
| Within ±5% | | | train 21 of 41; validation 12 of 41 | train 10 of 41; validation 9 of 41 |

**Count within ±5%** (same seeds, D1 references reused):

| Arm | Matches | Train | Validation |
| --- | ---: | --- | --- |
| synthetic-alpha-01, captain (D1) | 2,000 | 3 of 40 | 1 of 40 |
| c3, captain (D1) | 2,000 | 6 of 41 | 8 of 41 |
| **s3c-3, captain** | **2,000** | **21 of 41** | **12 of 41** |
| synthetic-alpha-01, autopilot (D1) | 1,000 | 2 of 40 | 1 of 40 |
| c3, autopilot (D1) | 1,000 | 12 of 41 | 14 of 41 |
| **s3c-3, autopilot** | **2,000** | **10 of 41** | **9 of 41** |

**First-innings ball mix by phase and dismissal mix** (both innings for dismissals):

| | Dot %, overs 1-10 / 11-40 / 41-50 | Four % | Six % | Wickets per 10 overs | Caught / bowled / lbw / run out / stumped |
| --- | --- | --- | --- | --- | --- |
| Real train | 65.2 / 48.9 / 33.7 | 10.19 / 6.51 / 9.34 | 0.81 / 1.27 / 4.15 | 1.30 / 1.27 / 3.45 | 63.4 / 17.4 / 10.1 / 6.6 / 2.4 |
| Real validation | 65.8 / 48.3 / 36.7 | 11.68 / 7.16 / 9.10 | 1.45 / 1.81 / 5.27 | 1.55 / 1.46 / 3.69 | 62.7 / 19.9 / 11.4 / 4.3 / 1.6 |
| c3, captain | 65.0 / 47.3 / 39.0 | 7.83 / 5.62 / 8.37 | 0.75 / 1.67 / 5.36 | 3.40 / 1.20 / 3.71 | 46.9 / 31.7 / 14.1 / 6.3 / 0.7 |
| s3c-3, captain | 60.4 / 53.0 / 30.6 | 9.79 / 6.89 / 7.78 | 0.76 / 1.41 / 4.15 | 1.84 / 1.08 / 3.56 | 56.6 / 22.2 / 9.6 / 9.8 / 1.5 |
| s3c-3, autopilot | 58.3 / 51.1 / 36.3 | 12.49 / 9.16 / 6.56 | 0.85 / 1.72 / 2.46 | 1.49 / 1.09 / 1.86 | 60.8 / 20.7 / 10.4 / 7.7 / 0.0 |

### B3. Every miss

- **captain, against train** (20 of 41): `inn1.runs.sd` +8.1%; `inn2.overs1to10.runRate` -10.8%; `inn2.overs11to40.runRate` +6.6%; `inn2.overs41to50.runRate` -7.3%; `inn1.wicketShare.overs1to10` +40.2%; `inn1.wicketShare.overs11to40` -14.3%; `inn1.fow1.over` -25.0%; `inn1.fow3.over` -14.6%; `inn1.fow5.over` -10.8%; `all.extras.perInnings` -23.7%; `all.byes.perInnings` +19.8%; `all.legByes.perInnings` -88.1%; `inn1.allOut.rate` +7.8%; `inn2.allOut.rate` -9.5%; `chase.250to299.success` +13.2%; `chase.300to349.success` +12.2%; `chase.350plus.success` +36.8%; `teams.inn1RunsScored.trueSd` -58.5%; `teams.inn1RunsConceded.trueSd` not measurable (real value 0 or no case); `teams.winShare.trueSd` -31.1%.
- **captain, against validation** (29 of 41): `inn2.runs.mean` +7.3%; `inn1.runs.sd` -9.5%; `inn1.overs1to10.runRate` -8.9%; `inn1.overs41to50.runRate` -5.2%; `inn2.overs1to10.runRate` -17.6%; `inn2.overs41to50.runRate` -5.5%; `inn1.wickets.mean` -6.1%; `inn2.wickets.mean` -6.7%; `inn1.wicketShare.overs1to10` +26.4%; `inn1.wicketShare.overs11to40` -18.1%; `inn1.wicketShare.overs41to50` +12.4%; `inn1.fow1.over` -9.4%; `inn1.fow3.over` -6.0%; `inn1.fow5.over` -5.9%; `all.fourPct` -10.0%; `all.sixPct` -27.2%; `all.boundaryPct` -13.6%; `all.extras.perInnings` -22.4%; `all.noBalls.perInnings` -19.7%; `all.byes.perInnings` +12.9%; `all.legByes.perInnings` -86.0%; `inn1.allOut.rate` -30.5%; `inn2.allOut.rate` -22.9%; `chase.under200.success` -7.1%; `chase.250to299.success` +6.6%; `chase.350plus.success` not measurable (real value 0 or no case); `teams.inn1RunsScored.trueSd` -47.2%; `teams.inn1RunsConceded.trueSd` +41.8%; `teams.winShare.trueSd` +8.7%.
- **autopilot, against train** (31 of 41): `inn1.runs.mean` +10.0%; `inn2.runs.mean` +10.9%; `inn1.runs.p10` +17.4%; `inn1.runs.p50` +8.8%; `inn1.runs.p90` +7.4%; `inn1.overs1to10.runRate` +12.5%; `inn1.overs11to40.runRate` +19.1%; `inn1.overs41to50.runRate` -19.3%; `inn2.overs11to40.runRate` +14.2%; `inn2.overs41to50.runRate` -11.6%; `inn1.wickets.mean` -20.1%; `inn2.wickets.mean` -16.0%; `inn1.wicketShare.overs1to10` +42.6%; `inn1.wicketShare.overs11to40` +7.9%; `inn1.wicketShare.overs41to50` -28.8%; `inn1.fow1.over` -5.6%; `inn1.fow5.over` -7.9%; `inn1.fow7.over` -8.7%; `all.fourPct` +18.4%; `all.boundaryPct` +15.0%; `all.extras.perInnings` -23.3%; `all.byes.perInnings` +12.4%; `all.legByes.perInnings` -88.1%; `inn1.allOut.rate` -47.2%; `inn2.allOut.rate` -59.0%; `chase.200to249.success` +12.0%; `chase.250to299.success` +34.5%; `chase.300to349.success` +21.1%; `teams.inn1RunsScored.trueSd` -66.2%; `teams.inn1RunsConceded.trueSd` not measurable (real value 0 or no case); `teams.winShare.trueSd` -7.3%.
- **autopilot, against validation** (32 of 41): `inn1.runs.mean` +9.2%; `inn2.runs.mean` +17.2%; `inn1.runs.sd` -20.2%; `inn1.runs.p10` +27.6%; `inn1.runs.p50` +8.8%; `inn1.overs11to40.runRate` +13.2%; `inn1.overs41to50.runRate` -20.3%; `inn2.overs1to10.runRate` -5.0%; `inn2.overs11to40.runRate` +10.7%; `inn2.overs41to50.runRate` -9.9%; `inn1.wickets.mean` -25.3%; `inn2.wickets.mean` -17.9%; `inn1.wicketShare.overs1to10` +28.5%; `inn1.wicketShare.overs41to50` -20.3%; `inn1.fow1.over` +14.2%; `inn1.fow3.over` +5.5%; `all.fourPct` +10.2%; `all.sixPct` -28.0%; `all.extras.perInnings` -22.0%; `all.noBalls.perInnings` -18.4%; `all.byes.perInnings` +6.0%; `all.legByes.perInnings` -85.9%; `inn1.allOut.rate` -66.0%; `inn2.allOut.rate` -65.1%; `chase.under200.success` -8.9%; `chase.200to249.success` +9.0%; `chase.250to299.success` +26.7%; `chase.300to349.success` +11.8%; `chase.350plus.success` not measurable (real value 0 or no case); `teams.inn1RunsScored.trueSd` -56.9%; `teams.inn1RunsConceded.trueSd` +32.2%; `teams.winShare.trueSd` +46.1%.

**Why they miss, and what would close them** (captain unless stated):

| Miss | Why | What would close it |
| --- | --- | --- |
| Overs 1 to 10 share of wickets (0.23 against 0.16), first, third and fifth wicket too early (over 6.0 against 8.0 for the first) | The choice rule kept s3a-2 (1.9 early wickets per 10 overs) over the on-target s3a-5 (1.3), because removing early wickets raised middle-overs scoring, which J penalised more. After 3b fixed the middle overs, the early term was not revisited | A short stage 4: rerun the bisection on the early term from s3c-3 (run values now in place), same rule. [Inference] The trade-off that drove the 3a choice should now be much smaller |
| Leg-byes (0.4 against 3.4 an innings), so extras (-24%); byes (+20%) | The run values after a miss or pad are still synthetic-alpha-01's (`runs.NONE`); the legality component does not touch them | A one-day miss and pad run-value term (a PAD "1" term and a MISS "1" term), fitted to leg-byes and byes |
| Second-innings run rate: overs 1 to 10 (-11%), 11 to 40 (+7%), 41 to 50 (-7%) | The one-day captain's chase policy, not the delivery model (first-innings phase rates are all within ±5%) | A one-day captain review, as C3 to C7 did for T20 |
| First-innings SD of totals (+8%), all-out rates (+8%, -10%) | Follow from the early wickets and the second-innings captain policy | Follow the two fixes above |
| Chases of 250 to 349 (+12 to +13%), 350 and over (+37%) | Real band samples are small (42 to 150 chases; intervals of ±8 to ±15 points); the game chases slightly better in these bands | Mostly sampling; report with intervals at release (owner decision 1) |
| Team spread (runs scored SD 10.6 against 25.6; win share SD 0.111 against 0.161) | The fictional clubs are near-equal by construction (section B4 below) | World generation, a later release (section B4 below) |
| Validation only: four % (-10%), six % (-27%), boundary % (-14%), overs 1 to 10 run rate (-9%), wickets (-6%), all-out rates | Real one-day scoring rose from the train to the validation period (six % 1.67 to 2.28; powerplay run rate 4.79 to 5.21). The fit uses train only, as registered | A deliberate choice for the owner: fit to the whole 2015 to 2024 period, or weight recent years, in a later fit statement |
| Autopilot: totals +10%, middle overs +19%, death overs -19%, wickets -20%, all-out rates -47% and -59% | The fixture autopilot holds aggression at 2 all innings; on s3c-3, with fewer early wickets and more middle-overs runs, it scores fast early and slow late and is rarely bowled out. On c3 its early collapses happened to offset this, which is why c3's autopilot count was higher | An autopilot phase policy (owner decision 3, 1 December: measure, commit, then fix in its own pull request) |

### B4. Team spread (B3): measurement, experiment and proposal

**Measurement.** True between-team SD (method of moments, teams with at least 20 result matches):

| | Teams | 1st-inns runs scored | Runs conceded | Win share | Win-share range |
| --- | ---: | ---: | ---: | ---: | ---: |
| Real train (11 teams; Ireland and Zimbabwe included) | 11 | 25.6 (20.5 to 33.0) | 0.0 (0.0 to 17.8) | 0.161 (0.139 to 0.209) | 0.46 |
| Real validation | 8 | 20.1 (10.5 to 47.9) | 21.1 (0.0 to 47.3) | 0.102 (0.055 to 0.211) | 0.38 |
| synthetic-alpha-01, captain | 8 | 0.0 | 1.6 | 0.014 | 0.08 |
| c3, captain | 8 | 8.4 | 30.4 | 0.087 | 0.26 |
| s3c-3, captain | 8 | 10.6 | 30.0 | 0.111 | 0.32 |
| s3c-3, captain, club offset k = 4 (1,000 matches) | 8 | 34.9 | 53.1 | 0.248 | 0.69 |
| s3c-3, captain, club offset k = 8 (1,000 matches) | 8 | 59.4 | 85.6 | 0.305 | 0.85 |

Values: `d1-stage3-analysis.json` and `d1-stage3-team-spread.json`. Real "runs conceded" has a wide interval and its point estimate is 0 on train, so it is a weak target.

**Why the clubs are so even.** `scripts/generate-fictional-world.py` (`LC_FICTIONAL_WORLD_GENERATOR_V1`) gives every club the same 20-player role template and draws each skill as a role centre plus independent uniform jitter of ±15. There is no club-level strength term, so club means differ only by the jitter averaged over a squad: the suggested ODI elevens' mean batting rating (top seven) has an SD across clubs of 1.7 rating points, and the top five bowlers' mean bowling rating 2.4. The calibrated skill terms turn that into some spread (win-share SD 0.111 on s3c-3), mostly through bowling (runs conceded SD 30; the club with the best attack, team-03, wins 65%). Youth intake (`generateYouthProspect`) is club-agnostic too, so careers do not grow a spread from the world either.

**Experiment.** A fixed club offset of round(k x q) rating points (q the eight normal quantiles; offsets SD about 0.94 k) on the generator's batting and bowling ratings (deviation 1 in B1). Spread grows quickly: k = 4 already overshoots every real target. Interpolating the added variance (in quadrature over s3c-3's own spread, linear in k): the real train win-share SD needs k of about **2.1**, the real train runs-scored SD about **2.8**, and the validation runs-scored SD about 2.1. First-innings total SD rises with k (71 at k = 0, 86 at k = 4, 114 at k = 8, against 66 train and 79 validation), and mean totals barely move (269, 272, 280).

**Proposal (for a later release; nothing here changes the world or any generator).**
1. **A new world-generator version**, `LC_FICTIONAL_WORLD_GENERATOR_V2`, adding one club strength draw per club: a club offset from eight fixed normal quantiles, scaled to an SD of about **2.5 rating points** (range about ±3.8), assigned to clubs by a seeded shuffle so each new world has a different order but the same spread. Apply it to every batting and bowling skill of the club's squad in all three formats, before the existing jitter and clamp. Optionally split it into separate batting and bowling offsets with a seeded correlation, so that some clubs are batting sides and others bowling sides, as real full members are.
2. **Scope:** a new world pack (for example `fictional-eight-02`) for new careers and new exhibitions only. `fictional-eight-01`, every save, export and world copy (ADR 034) stays as it is and replays byte for byte; a world never changes version.
3. **Keep the spread in careers:** youth intake and recruitment are club-agnostic today, so the spread would decay over seasons. Either a club-specific academy quality (the same offset, smaller, on prospects' ceilings) or a budget link in the squad economy would hold it. Measure it with the long-career soak.
4. **T20 too:** the world is shared, so T20 results would spread as well; the T20 calibration (C1 question 1) chose its own target and would need the same measurement before such a world is the default.
5. **Measure before release:** the target is the real train figure with its interval (win-share SD 0.139 to 0.209; runs scored 20.5 to 33.0), on 2,000 matches for each format's captain and autopilot, and the scale fixed by a pre-registered bisection on k, the same way as stage 3a.

## Part C: verification

Linux container, Node 22, Python 3.13, `NODE_OPTIONS=--max-old-space-size=4096`, worktree on branch `stage-d/odi-calibration-stage3`. Results below were recorded on the revisions named; see the pull request description for the final head.

| Check | Command | Revision | Result |
| --- | --- | --- | --- |
| Build | `npx tsc -b` | `e8b7404` (base) | PASS (exit 0) |
| Typecheck | `npm run typecheck` | `90b0d21` plus the stage 3 code (committed as `16707ab`) | PASS (exit 0) |
| Lint | `npm run lint` | same | PASS (exit 0) |
| Stage-d tests | `npx vitest run --maxWorkers=2 tests/unit/stage-d-odi-stage3.test.ts tests/unit/stage-d-odi-research-generator.test.ts tests/unit/stage-d-odi-metrics.test.ts` | `16707ab` (19 tests) and again after the spread fix (`8838aa1`, 19 tests) | PASS (exit 0) |
| Harness identity | the two identity tests above (no components = synthetic-alpha-01 ball for ball; calibrated-t20-03 components = the real generator), and stage 3 terms at zero = c3 ball for ball | as above | PASS |
| Python extract tests | `python3 -m unittest discover -s tests -p test_d1_real_extract.py` | not touched | NOT RUN (no Python file changed) |
| Vectors | `npm run vectors:check` | `8838aa1` code plus these documents | PASS (exit 0): 24 random-address and 8 state-hash vectors |
| Game files | `git diff e8b7404 --name-only` outside `docs/pavilion/stage-d/`, `scripts/stage-d/`, `tests/unit/stage-d-*` | `8838aa1` code plus these documents | none: no game, engine, generator, pack, registry, schema, fixture or persisted-format file changed |
| Build, typecheck, lint again | `npx tsc -b`, `npm run typecheck`, `npm run lint` | `8838aa1` code plus these documents | PASS (each exit 0) |
| First spread runs | `bash scripts/stage-d/d1-run-game.sh ... --team-spread=4` (and 8) | `0b6ff87` | FAIL (exit 1, `LC_ODI_INVALID_FROZEN_SETUP`, no records): fixed in `8838aa1` (deviation 1), rerun PASS |

**Attribution.** Real targets contain information from Cricsheet (https://cricsheet.org/), made available under the Open Data Commons Attribution License (ODC-By) 1.0, https://cricsheet.org/licensing/. Only derived aggregates and match identifiers are in this repository; no raw Cricsheet file is committed.

**Note on the authority record.** The owner decisions of 2 December cited in the header (`docs/decisions/OWNER_DECISIONS_2026-12-02.md`) are in PR #228, which is not merged into this branch's base `e8b7404`; the file exists on that pull request's branch.

## Part D: reproduce

```bash
# stage 3 fit (each stage runs to its registered stop rule and choice)
bash scripts/stage-d/d1-stage3-run.sh 3a docs/pavilion/stage-d/fit/c3-params.json /home/user/lcx-data/d1/fit/c3/records.json
bash scripts/stage-d/d1-stage3-run.sh 3b docs/pavilion/stage-d/fit/s3a-2-params.json /home/user/lcx-data/d1/s3/s3a-2/records.json
bash scripts/stage-d/d1-stage3-run.sh 3c docs/pavilion/stage-d/fit/s3b-4-params.json /home/user/lcx-data/d1/s3/s3b-4/records.json
# measurement
P=docs/pavilion/stage-d/fit/s3c-3-pack.json G=/home/user/lcx-data/d1/game
bash scripts/stage-d/d1-run-game.sh $G/s3-captain 2000 0 --model=$P
bash scripts/stage-d/d1-run-game.sh $G/s3-autopilot 2000 0 --model=$P --driver=autopilot
bash scripts/stage-d/d1-run-game.sh $G/s3-spread4 1000 0 --model=$P --team-spread=4
bash scripts/stage-d/d1-run-game.sh $G/s3-spread8 1000 0 --model=$P --team-spread=8
# analysis: d1-analyse.ts as in D1 section 8, with the s3 record files (outputs d1-stage3-analysis.json, d1-stage3-team-spread.json)
```
