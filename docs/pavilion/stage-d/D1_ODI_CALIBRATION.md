# Stage D slice D1: the one-day model against real men's ODI cricket (research only)

**Status: research record; released 3 December 2026 (section 7a).** Sections 1 to 6 and 8 to 10 are the research as written: they changed nothing in the game. On 3 December 2026 the stage 4 candidate s4b-3 was released as the registered model `calibrated-odi-01` for new one-day exhibitions ([ADR 045](../../decisions/ADR-045-GAMEPLAY-MODEL-ONE-DAY.md)), and the one-day holdout was read once, after the model was frozen; section 7a records the release, the measurement of the frozen model and the holdout result. No criterion is marked passed: the owner accepts tolerances and measurements.

**Authority.** Owner directive, Priority 0 item 2 ("ODI first"): measure and close the gap between the game's one-day model and real men's ODI cricket.

Measured on branch `stage-d/odi-calibration-research`, based on `main` at `dba73c1`, 1 and 2 December 2026. Model `synthetic-alpha-01`; one-day captain `LC_ODI_TACTICAL_CAPTAIN_V2`.

## Headline

1. **The current one-day model is far from real men's ODIs.** With the tactical captain on both sides (2,000 matches), the first innings averages **163 runs against 266** real (-39%), the side is all out in **94%** of first innings against 32%, overs 41 to 50 go at **5.2 an over against 7.8**, dot balls are **60.6% against 50.3%**, and chases of 250 or more almost never succeed. Only **3 of 40** headline metrics are within ±5% of the train split (1 of 40 against the validation split). The fixture autopilot, which plays computer-run one-day tournament matches, is no better (149 runs, 2 of 40).
2. **The candidate `calibrated-odi-01` (c3)** reuses the T20 calibrated components (skill V5 re-centred on ODI ratings, delivery V4, tactics V1) and fits nine one-day phase terms to the train split. With the captain on both sides (2,000 matches) it scores **235** first-innings runs (-12%), puts the overs 11 to 40 and 41 to 50 run rates and the dot rate within ±5%, and matches overall chase success: **6 of 41** within ±5% against the train split and **8 of 41** against the validation split. With the autopilot (1,000 matches) it is within ±5% on **12 of 41** (train) and **14 of 41** (validation), including both innings totals (266.7 and 225.0).
3. **The biggest remaining gap is early wickets.** The candidate takes 3.4 wickets per 10 overs in overs 1 to 10 against 1.3 real. To reach the real powerplay dot rate it adds misses, and in this engine every miss, including a ball left alone, is a bowled or lbw chance. A pre-registered second fitting stage added a bowled and lbw term by phase; its proportional rule overshot in both directions and the choice rule kept c3 (section 5b). A bounded search on that one term is the obvious next step.
4. **Some gaps are outside the delivery model and the candidate cannot close them:** extras (wides 2.7 against 7.3 an innings; the legality stage is synthetic-alpha-01's and no calibrated component touches it), the spread across teams (the fictional world's ratings and the suggested elevens are much more even than real full members), and dismissal kinds (too many bowled, too few caught).
5. **Nothing is promoted.** Section 7 sets out what a runtime rollout would need, as a proposal for the owner.
6. **Stage 3 (2 December, after owner decisions B1 to B4):** a pre-registered third fitting stage chose candidate s3c-3, within ±5% on 21 of 41 metrics against train with the captain; see [D1_STAGE3_ODI_CALIBRATION.md](D1_STAGE3_ODI_CALIBRATION.md).
7. **Stage 4 (2 December):** a pre-registered fourth stage (leg-byes and byes, then the overs 1 to 10 bowled and lbw term fitted jointly with an overs 11 to 40 block) chose candidate s4b-3: overs 1 to 10 at 1.29 wickets per 10 overs against 1.30 real with the middle overs still in band, within ±5% on 25 of 41 metrics against train and 20 of 41 against validation with the captain; see [D1_STAGE4_ODI_CALIBRATION.md](D1_STAGE4_ODI_CALIBRATION.md).

## 1. Data, cohort and splits

| Item | Value |
| --- | --- |
| Source | Cricsheet `odis_json.zip`, https://cricsheet.org/downloads/odis_json.zip, ODC-By 1.0 (https://cricsheet.org/licensing/) |
| Acquisition | `scripts/stage-d/d1-acquire.py`, 1 December 2026 23:04 UTC; raw archive in `/home/user/lcx-data/d1/` (outside the repository, not committed) |
| Archive SHA-256 | `9a508b6fbc1f777d8bebee531273496a17323a2079392cb38cade7342313a70e` (21,973,031 bytes, 3,246 matches: 2,626 men's, 620 women's) |
| Licence notice SHA-256 | `11a6d83734845ad09d809667aa219857a5b985b28c258a2eebf5677668a6bd3b` (the same notice as the T20 archive) |
| Cohort | `gender == male`, `team_type == international`, `match_type == ODI`, `overs == 50`, both teams among the 12 ICC full members, first day on or after **2015-07-05** |
| Train (fitting) | 2015-07-05 to 2022-12-31: **549 matches** (505 counted first innings, 463 counted second innings) |
| Validation (model choice, out-of-sample report) | 2023-01-01 to 2024-12-31: **153 matches** (137 first, 122 second) |
| Holdout (untouched) | 2025-01-01 to 2026-11-22: **126 matches**. Ids and dates only; the extraction never reads their innings. Reserved for one later, owner-approved final check. |
| Excluded | 620 women's; 545 men's with an associate side; 1,253 full-member matches before 2015-07-05 |

Match ids and dates per split: `d1-splits.json`.

**Why this cohort.**
- **Full members only**, as the owner decided for T20 in C1 (25 November 2026: full-member internationals, the 12-team list of `scripts/stage-c/c1-real-extract.py`). Matches against associates are mismatches that widen every spread; the game's eight fictional clubs are meant to be comparable sides. Cricsheet's ODI archive does include Afghanistan, unlike its T20 archive.
- **From 5 July 2015**, the first day of the current ODI playing conditions: two fielders outside the circle in overs 1 to 10, four in overs 11 to 40 and five in overs 41 to 50, with no batting powerplay. These are exactly the game's one-day field limits (`validateODIField`: at most 2, 4 and 5 outside the circle by legal balls 0 to 59, 60 to 239 and 240 to 299). Earlier eras had different powerplays and a different death-overs field, so their phase rates are not comparable. Two new balls (one from each end) applied throughout this era.
- [Inference] Rule change and team strength aside, ODI scoring rose through this era (the validation period includes the 2023 World Cup in India). A date split therefore also tests drift, which is the point of a date split.

**Splits are fresh.** Every earlier holdout in the repository (M7E, M7G, C1 to C8) is a T20 holdout from the T20 archive; none is touched. The ODI split is fixed in the extraction script before any analysis, by date only, and the holdout's innings are never parsed.

**Innings counted.**
- A first innings counts when it ended all out or after 50 overs (298 legal balls or more, which allows for the few miscounted overs Cricsheet records).
- A second innings counts when the first counted, and the match was not shortened: the target is for 50 overs, no D/L or DLS method, not a no result.
- Super-over innings are dropped. Retired hurt and retired not out are not wickets.
- [Inference] A first innings that was all out inside a match already shortened before the start is counted; such matches are rare and their per-ball rates are ordinary.

## 2. Metrics (both sides through one code path)

`scripts/stage-d/odi-metrics.ts` computes every metric from a per-match record that both the real extraction (`d1-real-extract.py`) and the game harness (`d1-odi-game.ts`) write. Its fold is checked against the Python fold on a shared fabricated match (`tests/fixtures/stage-d/d1-fold-fixture.json`).

| Metric | Definition |
| --- | --- |
| Runs per innings | mean, SD and P10 / P50 / P90 of counted innings totals (all runs, extras included), first and second innings |
| Run rate by phase | runs of every kind per 6 legal balls, overs 1 to 10, 11 to 40 and 41 to 50 (phase by legal balls bowled before the ball) |
| Wickets per innings | mean; wickets per 10 overs by phase; share of an innings' wickets by phase |
| Fall-of-wicket timing | the over (legal balls / 6) at which the k-th wicket fell, mean over innings in which it fell; the share of innings in which it fell |
| Dot % | legal balls on which no run of any kind was scored (a wicket ball with no run is a dot), both innings |
| Boundary % | legal balls with a four, a six, or either, off the bat as a boundary |
| Extras | wides, no-balls, byes and leg-byes, runs per innings |
| All-out rate | share of counted innings that ended with 10 wickets |
| Chase success by target band | share of chases won (tie = half), target = first-innings total + 1, bands under 200, 200 to 249, 250 to 299, 300 to 349, 350 and over |
| Spread across teams | between-team SD of mean first-innings runs scored and conceded, and of win share, by method of moments (observed variance of team means minus the mean sampling variance), teams with at least 20 result matches; and the range of win shares |

**Tolerance.** The gap is game / real - 1. Within ±5% is "within band". Real values carry sampling error: the train split's match-bootstrap 95% interval (200 replicates) is shown next to each value, and for several metrics (chase bands, team spread, sixes) the interval itself is wider than ±5%.

## 3. Game harness

`scripts/stage-d/d1-odi-game.ts`, one record per match.
- **Set-up:** the repository's one-day measurement convention (`scripts/pavilion-odi-death-overs-measure.ts`): the frozen 100-seed corpus (`tests/fixtures/t20/seed_corpus.json`) gives each match's seed, team pair and ground on the one-day template `tests/fixtures/world/odi-valid-setup.json`; each side is the suggested ODI eleven. Repeat r > 0 appends `-d1r<r>` to each seed, in memory only. Measurements use repeats 0 to 19 (2,000 matches); fitting uses repeats 20 to 23 (400 matches), which no measurement uses.
- **Drivers:** `captain` (default): the one-day tactical captain `LC_ODI_TACTICAL_CAPTAIN_V2` on both sides (`apps/batch` `tacticalODIStep`, the same advice the exhibition AI opponent follows). `autopilot`: the fixture autopilot (`odiFixtureAutopilotStep`), which plays every computer-run one-day tournament match.
- **Models:** `synthetic-alpha-01` runs the engine exactly as the game does. A candidate's deliveries come from `scripts/stage-d/odi-research-generator.ts`, a research copy of the generator that takes its calibrated components as an argument, and are committed through the engine's own `applyODIFixtureResolution`, so the scoring kernel, rules, reducer, ledger and captain are the engine's. Two unit tests (`tests/unit/stage-d-odi-research-generator.test.ts`) show that this path with no components reproduces `synthetic-alpha-01` ball for ball, and with `calibrated-t20-03`'s components equals the real generator called with `calibrated-t20-03`.
- **One command for 10,000 matches:** `bash scripts/stage-d/d1-run-game.sh <out-dir> 10000` (two jobs, about two hours on two cores; 2,000 matches take about 25 minutes).

## 4. The candidate `calibrated-odi-01`

### 4a. Fit statement (written before any candidate after c0 was run)

**Structure** (`scripts/stage-d/d1-candidate.ts`), reusing the T20 calibrated components where they fit:
- **Skill:** calibrated-t20-01's skill V5 terms unchanged, re-centred on the world pack's ODI rating means by C2's rule (timing 61, power 60, defence 59, rotation 59, control 61, movement 60, variation 59; the T20 centres are 60, 64, 59, 60, 60, 62, 60), because the one-day engine reads `skills.ODI`. No one-day skill differentiation is fitted in D1 (section 7).
- **Delivery:** calibrated-t20-03's delivery V4 unchanged (run values after contact, ring and deep cover, the aggression and spread-field terms, catch chances, dismissal intercepts, stumping, pitch), plus one-day phase keys for the phase-keyed terms. On the T20 packs those terms exist only for T20 phases, so on one-day phases they add nothing.
- **Tactics:** calibrated-t20-01's tactics V1 unchanged (design choices, not fitted).
- **Fixed one-day values:** edge intercept 0 by phase; hit-wicket intercept -16,000 (the T20 value); the C7 top-aggression aerial catch term carried over by phase analogy (overs 1 to 10: 2,300; later: 0).

**Fitted parameters (9), nothing else:** for each phase (overs 1 to 10, 11 to 40, 41 to 50):
1. the MISS and PAD contact intercept (tied), aimed at first-innings dot %;
2. the AERIAL contact intercept, aimed at first-innings six %;
3. the catch-chance term (aerial and edge tied), aimed at first-innings wickets per 10 overs.

**Candidates.** c0: all nine values 0 (calibrated-t20-03's components with no one-day phase terms). Each next candidate comes from the last by a fixed rule (`scripts/stage-d/d1-fit.ts step`), train figures only:
- miss and pad: add 10,000 x (logit(real dot) - logit(game dot)) / slope, rounded to 100;
- aerial: add 10,000 x (ln(real six %) - ln(game six %)) / slope, rounded to 100;
- slope: the secant of the last two candidates that differ in that parameter when it is positive, otherwise the default (0.37 and 0.8, from the shares of no-contact balls and aerial shots);
- catch-chance term: add 2,400 x (real / game wickets per 10 overs - 1) / 0.63, rounded to 50 (2,400 is the mean base catch opportunity, 0.63 the real caught share);
- bounds: intercepts within ±30,000; catch term within -2,400 to +6,000.
- At most six candidates after c0; the fit stops early if a step changes no value.

**Objective** J = sum of ((game - real) / scale)^2 over first-innings run rate (scale 0.1), wickets per 10 overs (0.08), dot % (1.0), four % (0.4) and six % (0.2) in each phase, first-innings runs (5), first-innings wickets (0.2) and second-innings runs (5). Fit J uses the train split; validation J the same terms against the validation split.

**Choice** (`d1-fit.ts choose`): eligible if fit J is at most 1.5 times the smallest fit J; chosen: the eligible candidate with the smallest validation J (ties: smaller fit J).

**Measurement after the choice:** the chosen candidate at 2,000 matches (repeats 0 to 19) with the captain, and 1,000 matches with the autopilot, against both real splits, through the same analysis as the baseline.

### 4b. Stage 1 result (summary; full table in section 5)

Candidates c0 to c6 were run as stated (400 matches each, fitting seeds). The choice rule picked **c3** (fit J 1,096.9, validation J 981.5; smallest fit J 1,073.7 by c6). The largest remaining term, by far, is first-innings wickets in overs 1 to 10: about 3.4 per 10 overs against 1.30 real, with the catch-chance term at its lower bound (-2,400) from c2 onward. The cause is structural: to reach the real powerplay dot rate (65%) the rule raised the miss and pad intercept, and every extra miss or pad is a bowled or lbw chance. In the engine a miss includes a ball left alone (`attemptedStroke` is always true), so a new-ball leave carries the same bowled and lbw risk as a swing and a miss. Stage 1 has no lever on that risk.

### 4c. Stage 2 fit statement (written after stage 1 and before any stage 2 candidate was run)

- **One added lever, three values:** `dismissalPhase`, added by phase to the bowled and lbw intercepts after a miss or pad (tied; the existing `dismissalPhaseBp` slot that calibrated-t20-02 uses for T20 phases, here with one-day keys). Start: 0.
- **Start:** c3, the stage 1 choice. History for the secant slopes: c0 to c6 with c3 moved to the end, then the stage 2 candidates.
- **Rule** (`d1-fit.ts step --stage=2`): the miss and pad, and aerial steps are stage 1's. The catch-chance terms are frozen at c3's values. The new term moves wickets: add 10,000 x ln(real / game wickets per 10 overs) / 0.275, rounded to 100, within ±30,000 (0.275 is the real train bowled-plus-lbw share of wickets).
- **Candidates:** c7 to c10 at most, same seeds, objective and sample size.
- **Choice:** the stage 1 rule over all candidates c0 to c10.


## 5. Results

### 5a. Every candidate (fitting seeds: corpus repeats 20 to 23, 400 matches, captain on both sides)

Real train: first-innings runs 266.0, wickets 8.00, second-innings runs 233.6, wickets per 10 overs in overs 1 to 10 1.30, run rate in overs 11 to 40 and 41 to 50 5.14 and 7.80. Parameters in bp: miss and pad / aerial / catch-chance term / bowled and lbw term, each for overs 1 to 10, 11 to 40, 41 to 50. Full record: `fit/candidates.json`; packs `fit/c<n>-pack.json`; choice `fit/final-choice.json`.

| Cand. | Miss and pad | Aerial | Catch term | Bowled, lbw term | 1st inns runs | 1st inns wkts | 2nd inns runs | Wkts / 10 overs, overs 1 to 10 | Run rate 11 to 40 / 41 to 50 | Fit J | Validation J | Eligible |
| --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | --- |
| c0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | none | 145.3 | 9.94 | 113.3 | 3.26 | 3.66 / 5.03 | 5,273 | 4,829 | no |
| c1 | 11,600 / -14,200 / -28,000 | -10,300 / 6,100 / 2,700 | -2,300 / -1,900 / -1,650 | none | 248.1 | 7.81 | 193.9 | 4.20 | 5.12 / 8.94 | 2,563 | 2,606 | no |
| c2 | 6,800 / -14,900 / -26,000 | -6,600 / 3,200 / 700 | -2,400 / 1,050 / 1,150 | none | 151.2 | 9.96 | 116.4 | 3.28 | 4.26 / 6.79 | 3,485 | 3,101 | no |
| **c3** | **7,700 / -22,600 / -27,700** | **-7,900 / 3,600 / -100** | **-2,400 / -850 / -450** | none | 230.4 | 9.16 | 181.5 | 3.44 | 5.06 / 7.62 | 1,097 | **981** | **yes, chosen** |
| c4 | 7,600 / -21,900 / -28,900 | -8,500 / 3,300 / -3,100 | -2,400 / -600 / -850 | none | 221.9 | 9.08 | 170.6 | 3.43 | 4.92 / 7.36 | 1,158 | 1,143 | yes |
| c5 | 7,500 / -22,200 / -30,000 | -8,600 / 2,600 / -5,100 | -2,400 / -850 / -350 | none | 229.5 | 9.07 | 181.1 | 3.42 | 5.05 / 7.13 | 1,083 | 1,056 | yes |
| c6 | 7,500 / -22,000 / -30,000 | -8,600 / -7,300 / -4,900 | -2,400 / -500 / -600 | none | 222.8 | 8.90 | 176.9 | 3.42 | 4.77 / 7.40 | 1,074 | 1,104 | yes |
| c7 | 7,500 / -20,200 / -30,000 | -8,500 / 1,400 / -5,500 | c3's | -30,000 / 2,300 / -3,900 | 318.8 | 7.43 | 285.1 | 0.42 | 6.62 / 8.13 | **851** | 990 | yes |
| c8 | 7,700 / -4,800 / -29,600 | -16,500 / -5,000 / -10,400 | c3's | 11,400 / 2,900 / -5,000 | 53.9 | 9.98 | 33.1 | 8.59 | 2.76 / 6.22 | 13,965 | 13,728 | no |
| c9 | 7,600 / -14,300 / -30,000 | -8,900 / -500 / -6,900 | c3's | -30,000 / -16,300 / -6,700 | 324.4 | 6.71 | 300.0 | 0.42 | 6.57 / 8.52 | 1,054 | 1,273 | yes |
| c10 | 7,600 / -10,700 / -29,900 | -9,000 / -1,500 / -7,900 | c3's | 11,200 / -6,500 / -7,300 | 81.5 | 9.87 | 45.7 | 8.31 | 3.24 / 6.57 | 11,941 | 11,777 | no |

**c3 is chosen** by the pre-registered rule: eligible candidates have fit J at most 1.5 x 850.9 (c7); of c3, c4, c5, c6, c7 and c9, c3 has the smallest validation J (981.5, against 989.8 for c7). Its components SHA-256 is `a5df94e5743460d6d8088516e6146c2b97e351d57b04509d959b1121bd87ae17` (`fit/c3-pack.json`).

### 5b. What the fit did, read plainly

- **Stage 1** converged on the middle and death overs within three steps: from c3 on, the run rate and dot % in overs 11 to 40 and 41 to 50 sit within a few per cent of the train split. The diagonal rule for the catch term overshot once (c1 to c2: middle-overs wickets 0.72 to 2.53 per 10 overs), because a catch-chance change also changes how long batters last and so the whole innings.
- **Overs 1 to 10 never converged on wickets.** The catch term sat at its lower bound from c2 on, and the remaining wickets came from misses: the bowled and lbw share of the candidate's wickets is 46%, against 27% real.
- **Stage 2** showed that the new term can remove those wickets (c7: 0.42 per 10 overs at -30,000), but its proportional step in log space jumped between the two bounds (c7 -30,000, c8 +11,400, c9 -30,000, c10 +11,200), so no candidate landed near the real 1.30. [Inference] The answer lies between 0 and -30,000; a bisection or secant rule on that one term, with the others held at c3's values, would very likely bring overs 1 to 10 and the totals close. That is a new fit statement and is left for the owner (section 10).
- The holdout was not read; the validation split was used only through validation J and the reported comparison.

### 5c. Gap per metric, ±5% tolerance (measurement seeds: repeats 0 to 19)

Captain on both sides: 2,000 matches each model. Autopilot: 1,000 matches each model (repeats 0 to 9). "**in**" marks a gap within ±5%. Real 95% intervals: match bootstrap of the train split, 200 replicates. All values: `d1-analysis.json`.

| Metric | Real train (95%) | Real validation | synthetic, captain | c3, captain: vs train | c3, captain: vs validation | synthetic, autopilot | c3, autopilot: vs train |
| --- | --- | --- | --- | --- | --- | --- | --- |
| First-innings runs, mean | 266.0 (260.0 to 272.3) | 267.9 | 162.9 (-38.8%) | 235.1 (-11.6%) | -12.2% | 149.1 (-43.9%) | 266.7 (+0.3% **in**) |
| Second-innings runs, mean | 233.6 (228.2 to 239.2) | 221.1 | 142.2 (-39.1%) | 187.5 (-19.7%) | -15.2% | 122.2 (-47.7%) | 225.0 (-3.7% **in**) |
| First-innings runs, SD | 66.00 (61.80 to 70.60) | 78.85 | 49.95 (-24.3%) | 90.43 (+37.0%) | +14.7% | 50.89 (-22.9%) | 77.98 (+18.1%) |
| First-innings runs, P10 | 178.8 (162.0 to 189.0) | 164.6 | 98.00 (-45.2%) | 111.0 (-37.9%) | -32.6% | 85.90 (-52.0%) | 160.0 (-10.5%) |
| First-innings runs, P50 | 273.0 (268.0 to 279.0) | 273.0 | 161.0 (-41.0%) | 239.0 (-12.4%) | -12.4% | 146.0 (-46.5%) | 275.0 (+0.7% **in**) |
| First-innings runs, P90 | 344.6 (337.0 to 355.0) | 365.2 | 231.0 (-33.0%) | 349.0 (+1.3% **in**) | -4.4% **in** | 220.0 (-36.2%) | 361.0 (+4.8% **in**) |
| Run rate, overs 1 to 10 (1st inns) | 4.79 (4.70 to 4.90) | 5.21 | 4.72 (-1.5% **in**) | 4.08 (-14.8%) | -21.6% | 4.67 (-2.4% **in**) | 4.68 (-2.3% **in**) |
| Run rate, overs 11 to 40 (1st) | 5.14 (5.05 to 5.23) | 5.40 | 4.12 (-19.9%) | 5.21 (+1.3% **in**) | -3.7% **in** | 4.16 (-19.0%) | 6.29 (+22.4%) |
| Run rate, overs 41 to 50 (1st) | 7.80 (7.62 to 8.03) | 7.89 | 5.17 (-33.7%) | 7.57 (-2.9% **in**) | -4.1% **in** | 4.66 (-40.3%) | 5.78 (-25.9%) |
| Run rate, overs 1 to 10 (2nd inns) | 5.19 (5.03 to 5.35) | 5.62 | 4.67 (-10.1%) | 3.92 (-24.4%) | -30.2% | 4.69 (-9.5%) | 4.72 (-8.9%) |
| Run rate, overs 11 to 40 (2nd) | 5.37 (5.28 to 5.46) | 5.54 | 4.29 (-20.1%) | 5.53 (+3.0% **in**) | -0.1% **in** | 4.22 (-21.4%) | 6.29 (+17.1%) |
| Run rate, overs 41 to 50 (2nd) | 6.91 (6.70 to 7.14) | 6.78 | 4.45 (-35.5%) | 5.86 (-15.1%) | -13.5% | 4.95 (-28.3%) | 5.49 (-20.6%) |
| Wickets, first innings | 8.00 (7.83 to 8.16) | 8.57 | 9.89 (+23.5%) | 9.09 (+13.6%) | +6.1% | 9.87 (+23.2%) | 8.14 (+1.7% **in**) |
| Wickets, second innings | 6.67 (6.35 to 6.93) | 6.82 | 6.70 (+0.6% **in**) | 7.06 (+5.9%) | +3.5% **in** | 7.53 (+13.0%) | 6.84 (+2.6% **in**) |
| Share of 1st-inns wickets, overs 1 to 10 | 0.163 (0.151 to 0.173) | 0.181 | 0.240 (+47.7%) | 0.373 (+129.4%) | +106.8% | 0.246 (+51.2%) | 0.334 (+105.5%) |
| Share, overs 11 to 40 | 0.468 (0.451 to 0.486) | 0.490 | 0.644 (+37.5%) | 0.374 (-20.0%) | -23.5% | 0.681 (+45.5%) | 0.469 (+0.2% **in**) |
| Share, overs 41 to 50 | 0.369 (0.349 to 0.388) | 0.330 | 0.116 (-68.5%) | 0.252 (-31.7%) | -23.5% | 0.073 (-80.3%) | 0.196 (-46.8%) |
| 1st wicket falls, over | 7.96 (7.21 to 8.69) | 6.58 | 4.34 (-45.4%) | 3.15 (-60.5%) | -52.2% | 4.19 (-47.4%) | 3.86 (-51.6%) |
| 3rd wicket, over | 23.58 (22.61 to 24.60) | 21.43 | 12.48 (-47.1%) | 11.53 (-51.1%) | -46.2% | 12.27 (-48.0%) | 14.59 (-38.1%) |
| 5th wicket, over | 35.67 (34.77 to 36.52) | 33.80 | 19.84 (-44.4%) | 21.36 (-40.1%) | -36.8% | 19.69 (-44.8%) | 25.13 (-29.5%) |
| 7th wicket, over | 41.85 (41.08 to 42.77) | 39.84 | 28.10 (-32.9%) | 33.50 (-19.9%) | -15.9% | 26.06 (-37.7%) | 32.85 (-21.5%) |
| Dot % | 50.27 (49.58 to 50.79) | 51.20 | 60.56 (+20.5%) | 50.24 (-0.1% **in**) | -1.9% **in** | 63.70 (+26.7%) | 48.50 (-3.5% **in**) |
| Four % | 7.99 (7.82 to 8.15) | 8.59 | 5.61 (-29.8%) | 6.40 (-19.9%) | -25.5% | 5.93 (-25.7%) | 8.47 (+6.0%) |
| Six % | 1.67 (1.58 to 1.76) | 2.28 | 1.59 (-4.4% **in**) | 1.86 (+11.8%) | -18.3% | 1.95 (+17.0%) | 2.14 (+28.5%) |
| Boundary % | 9.66 (9.42 to 9.87) | 10.87 | 7.20 (-25.4%) | 8.27 (-14.4%) | -24.0% | 7.88 (-18.4%) | 10.61 (+9.9%) |
| Extras per innings | 12.09 (11.68 to 12.43) | 11.88 | 5.03 (-58.4%) | 5.06 (-58.2%) | -57.4% | 4.71 (-61.1%) | 5.21 (-56.9%) |
| Wides per innings | 7.33 (7.05 to 7.59) | 7.47 | 2.26 (-69.2%) | 2.66 (-63.6%) | -64.4% | 2.09 (-71.5%) | 2.78 (-62.1%) |
| No-balls per innings | 0.57 (0.51 to 0.65) | 0.68 | 0.91 (+59.4%) | 1.10 (+92.5%) | +61.3% | 0.80 (+40.9%) | 1.13 (+98.0%) |
| Byes per innings | 0.81 (0.74 to 0.92) | 0.86 | 1.09 (+33.9%) | 0.92 (+12.8%) | +6.4% | 1.14 (+40.4%) | 0.89 (+10.0%) |
| Leg-byes per innings | 3.38 (3.21 to 3.56) | 2.86 | 0.77 (-77.1%) | 0.38 (-88.7%) | -86.7% | 0.67 (-80.0%) | 0.41 (-87.8%) |
| All out, first innings | 0.325 (0.281 to 0.369) | 0.504 | 0.939 (+189.1%) | 0.618 (+90.3%) | +22.7% | 0.943 (+190.4%) | 0.444 (+36.7%) |
| All out, second innings | 0.356 (0.311 to 0.398) | 0.418 | 0.380 (+6.6%) | 0.416 (+16.9%) | -0.4% **in** | 0.489 (+37.2%) | 0.317 (-11.1%) |
| Chase success, all | 0.522 (0.476 to 0.574) | 0.520 | 0.616 (+18.1%) | 0.524 (+0.5% **in**) | +0.7% **in** | 0.510 (-2.1% **in**) | 0.514 (-1.5% **in**) |
| Chase success, target under 200 | 0.947 (0.887 to 0.988) | 1.000 | 0.756 (-20.2%) | 0.850 (-10.3%) | -15.0% | 0.594 (-37.2%) | 0.920 (-2.8% **in**) |
| Target 200 to 249 | 0.750 (0.655 to 0.839) | 0.771 | 0.238 (-68.2%) | 0.586 (-21.8%) | -23.9% | 0.123 (-83.6%) | 0.670 (-10.7%) |
| Target 250 to 299 | 0.457 (0.375 to 0.535) | 0.485 | 0.053 (-88.3%) | 0.384 (-15.8%) | -20.7% | 0.032 (-92.9%) | 0.530 (+16.0%) |
| Target 300 to 349 | 0.295 (0.217 to 0.374) | 0.320 | 0.000 (-100.0%) | 0.195 (-34.0%) | -39.1% | 0.000 (-100.0%) | 0.288 (-2.6% **in**) |
| Target 350 and over | 0.119 (0.027 to 0.222) | 0.000 | n/a (n/a) | 0.129 (+8.7%) | n/a | n/a (n/a) | 0.086 (-27.5%) |
| Team spread: 1st-inns runs scored (true SD) | 25.57 (20.47 to 32.99) | 20.10 | 0.00 (-100.0%) | 8.44 (-67.0%) | -58.0% | 0.00 (-100.0%) | 9.70 (-62.1%) |
| Team spread: runs conceded (true SD) | 0.00 (0.00 to 17.75) | 21.13 | 1.56 (n/a) | 30.40 (n/a) | +43.9% | 5.47 (n/a) | 24.64 (n/a) |
| Team spread: win share (true SD) | 0.161 (0.139 to 0.209) | 0.102 | 0.014 (-91.6%) | 0.087 (-46.1%) | -15.0% | 0.000 (-100.0%) | 0.099 (-38.5%) |

| Within ±5% (of 40 or 41 measurable) | | | 3 | 6 | 8 | 2 | 12 |

### 5d. First-innings ball mix by phase (captain on both sides)

| | Dot %, overs 1-10 / 11-40 / 41-50 | Four % | Six % | Wickets per 10 overs |
| --- | --- | --- | --- | --- |
| Real train | 65.2 / 48.9 / 33.7 | 10.2 / 6.5 / 9.3 | 0.81 / 1.27 / 4.15 | 1.30 / 1.27 / 3.45 |
| synthetic-alpha-01 | 61.8 / 62.1 / 65.7 | 7.0 / 5.0 / 6.1 | 2.12 / 1.42 / 4.98 | 2.38 / 2.51 / 5.32 |
| calibrated-odi-01 (c3) | 65.0 / 47.3 / 39.0 | 7.8 / 5.6 / 8.4 | 0.75 / 1.67 / 5.36 | 3.40 / 1.20 / 3.71 |

Dismissal kinds, both innings (real train; synthetic; c3): caught 63.4%, 78.8%, 46.9%; bowled 17.4%, 14.3%, 31.7%; lbw 10.1%, 3.8%, 14.1%; run out 6.6%, 2.0%, 6.3%; stumped 2.4%, 0.03%, 0.7%. Singles: 33.2%, 25.5%, 35.0% of legal balls.

## 6. What lands within ±5%, what does not, and why

**Within ±5% for c3 with the captain** (train; validation adds the two marked):
- run rate in overs 11 to 40 (first and second innings) and overs 41 to 50 (first innings);
- dot %;
- P90 of first-innings totals;
- overall chase success (52.4% against 52.2%);
- validation only: second-innings wickets and second-innings all-out rate.

**With the autopilot** c3 also lands both innings totals, the P50 of first-innings totals, both innings' wickets, the middle-overs share of wickets, and chase success under 200 and from 300 to 349. The autopilot holds aggression at 2 all innings, so its middle overs run too fast (6.3 an over) and its death overs too slow (5.8): the totals match for the wrong reason, and the captain's figures are the better test of the phase shape.

**Not within ±5%, and why:**

| Gap (c3, captain) | Why | What would close it |
| --- | --- | --- |
| Wickets in overs 1 to 10 (3.4 against 1.3 per 10 overs), so early fall of wickets, first-innings all-out rate (62% against 32%), first-innings total (-12%), second-innings total (-20%), the P10 and SD of totals | Misses carry the bowled and lbw risk; the engine has no "leave" (every ball is an attempted stroke), so the dots the powerplay needs cost wickets. The candidate's run rate in overs 1 to 10 is also low (4.1 against 4.8) because the misses replace scoring shots | A bounded fit of the bowled and lbw term for overs 1 to 10 (section 5b); in the longer run, a leave branch in a new generator version |
| Second-innings run rate in overs 1 to 10 and 41 to 50 | The captain's chase policy: in a chase its aggression follows the required rate, which with early collapses is often either very low or very high | A one-day captain review together with the model, as C3 to C7 did for T20 |
| Four % (-20%), boundary % (-14%), six % (+12%) | Only the six rate was fitted. Fours come mostly from ground shots, whose run values are the T20 pack's; ODI ground shots go to the boundary less often in the death overs and more in the powerplay than T20's | One-day run values (ground and aerial) by phase, a further fitted term |
| Extras: wides 2.7 against 7.3, leg-byes 0.4 against 3.4, no-balls 1.1 against 0.6 per innings | The legality stage and the run values after a miss or pad are synthetic-alpha-01's; no calibrated component (T20 or one-day) touches them. Real ODI wides are called more strictly than T20 wides on the leg side | A one-day legality component (wides, no-balls) and miss or pad run values |
| Spread across teams: true SD of first-innings runs 8.4 against 25.6; of win share 0.087 against 0.161 | The fictional world's eight clubs and their suggested elevens are much more even than real full members, who include Zimbabwe and Ireland alongside India and Australia. Under synthetic-alpha-01 the spread is nil (0.0 and 0.014); the T20 skill terms restore part of it | The owner's choice of target (C1 question 1 for T20): a fictional league may want less spread than real internationals |
| Chase success by target band (200 to 349: -16% to -34%) | Follows from the low totals and early collapses; band sample sizes are also small (real train 42 to 150 chases per band, so intervals of about ±8 to ±15 points) | Follows the wicket fix |
| Dismissal kinds (caught 47% against 63%) | Same cause as the early wickets: too many bowled and lbw | Follows the wicket fix |

**Reading the ±5% band.** For several metrics the real sampling interval is wider than the band itself: chase bands, the six rate, team spread, P10 and P90. A game value outside ±5% can still lie inside the real interval, and the band should be read with the interval in section 5c. Real one-day scoring also rose from the train to the validation period (first-innings SD 66 to 79, six % 1.67 to 2.28, overs 1 to 10 run rate 4.79 to 5.21), so a model fitted to 2015 to 2022 is slightly behind current play.

## 7. Proposal for the owner: what a runtime rollout would require

This is a proposal only; nothing in it is built. Updated 2 December 2026 after stage 4 ([D1_STAGE4_ODI_CALIBRATION.md](D1_STAGE4_ODI_CALIBRATION.md)): the stage 4 candidate **s4b-3** (components SHA-256 `cdafa8a6ea5bf75f20d8cd3245448d44eba232e8308bc44e7f527e16539fe08d`) is within ±5% of the train split on **25 of 41** headline metrics with the captain (s3c-3: 21; c3: 6) and **20 of 41** against validation (s3c-3: 12), with first-innings totals of 264 against 266 real, overs 1 to 10 at 1.29 wickets per 10 overs against 1.30, the middle overs at 5.20 an over against 5.14, and extras at 11.5 an innings against 12.1. With the fixture autopilot it is within ±5% on 8 of 41 (train) and 11 of 41 (validation). With the new one-day autopilot V2 (`LC_ODI_FIXTURE_CAPTAIN_V2`, 3 December, [D1_ODI_AUTOPILOT_V2.md](D1_ODI_AUTOPILOT_V2.md)) it is within ±5% on 24 of 41 (train) and 18 of 41 (validation).

**Done:** the cohort is confirmed (B1); stage 3 (B2: the early bowled and lbw term by bisection, one-day run values, a one-day legality component) chose s3c-3; stage 4 closed the two largest model misses stage 3 left: early wickets (fitted jointly with a compensating middle-overs block, so both stay in band) and leg-byes and byes (a new optional research key, `missRunsBp`, on the existing run draw after a miss or pad, with no new or reordered draw).

**Still to do before an owner-approved release**, in order:

1. **Accept or close the remaining model misses** (stage 4 record, Part B3). Small ones a further fit could close: middle-overs wickets a little high on the measurement seeds (1.38 against 1.27 per 10 overs), so wickets 3 to 5 fall early and the first-innings all-out rate is 0.39 (train 0.33, validation 0.50); death-overs run rate -5%; leg-byes -14% against train (+2% against validation, by the registered choice rule); the overs 1 to 10 dot rate (58% against 65%, inside J but not a headline metric), whose miss and pad intercept was frozen in stage 4. In the captain rather than the model: second-innings run rate in overs 1 to 10 (-6%) and 41 to 50 (-9%). Known validation drift (report, not a fit): real six % rose from 1.5 to 1.8% (2015 to 2022) to 2.3% (2023 and 2024), so validation misses on six %, four % and boundary % are expected while the fit uses train only; whether a later fit uses 2015 to 2024 or weights recent years is an owner choice. The owner decides which are fixed in the model, which in a one-day captain review, and which are listed and accepted at release (decision 1: every miss is listed in the release pull request).
2. **Autopilot.** One-day tournament, tour and auction matches use the fixture autopilot V1, which holds aggression at 2 all innings: on s4b-3 it scores 285 a first innings (+7%), runs overs 1 to 40 too fast and overs 41 to 50 too slowly (-21%), and is bowled out in 22% of first innings against 33%. **Updated 3 December 2026 (owner decision 4 of 3 December):** a new, versioned one-day autopilot, `LC_ODI_FIXTURE_CAPTAIN_V2`, was registered, fitted and measured in its own pull request ([D1_ODI_AUTOPILOT_V2.md](D1_ODI_AUTOPILOT_V2.md)): the tactical captain's batting rule (tempo by phase, wickets in hand and chase state, public information only) with powerplay aggression 1, and overs given to the best bowlers rather than shared equally. On s4b-3, 2,000 matches: first innings 269 (+1.2%), death overs 8.12 an over (+4%), first innings bowled out 34%, 24 of 41 metrics within ±5% of train (V1: 8; the captain: 25). Remaining misses: the powerplay run rate (-9%) and early wickets, plus the model's and the world's misses listed there. On `synthetic-alpha-01` it is within ±5% on no metric (V1: one), so by the registered gate it is not wired into today's game: V1 stays for every match and save. **Still to do:** wire V2 for new one-day computer-run matches together with this release (a new tournament run version naming the model and the autopilot, and the steps in Part C of that document).
3. **Skill differentiation on one-day ratings**, as C1 to C3 did for T20: the candidate reuses T20 skill terms re-centred on ODI ratings and has not been tested for how much a better batter or bowler matters in one-day cricket.
4. **Team spread (B3).** The game's clubs are far more even than real full members (stage 3 record, Part B4). Spread is a world-generation matter, so it goes in its own later release for new careers and new worlds; it does not block the model release, but the release notes should say that one-day results between the fictional clubs are closer than between real full members.
5. **One holdout read** (B4): once, for the final candidate, immediately before release, published whether it passes or fails.
6. **A new model version.** Pack modules in `packages/data` (`calibrated-odi-01`: the skill, delivery and tactics components; the new run-value-by-phase, legality and miss or pad run (`missRunsBp`, stage 4) terms as new optional component keys), with pinned SHA-256 values and a model hash over the components, registered in `MODEL_REGISTRY` with `gameplay: false` until approved. Generator changes: the phase-keyed terms must read one-day phase keys (today they apply only when the phase starts with `T20_`); a run-value-by-phase term, a legality term and a miss or pad run term are new branches (the last adds terms to the existing run draw after a miss or pad, with no new draw). Every change must leave every existing model's draws byte for byte (the C2 to C7 pattern: new branches only behind a pack that carries the keys), proved by `generator:check`, `probability:check` and `vectors:check`.
7. **A versioned one-day set-up.** `odi-match.ts` hard-codes `synthetic-alpha-01` in its generator request and has no variation rating. A new `LC_ODI_SETUP_V2` (as `LC_T20_SETUP_V2` did for T20) naming the model and hash, with `validateODIMatchSetup` accepting V1 (unchanged, synthetic-alpha-01) and V2 (a registered gameplay model), and the engine reading the model from the set-up.
8. **Which modes.** In the T20 rollout order: new standalone one-day exhibitions first (quick match, custom one-day, imported-roster one-day), then new one-day tournaments, tours and auctions (`LC_TOURNAMENT_RUN_V2` already names a model), then one-day rain exhibitions (`LC_EXTRA_RULES_RECORD_V2` already names a model). Careers are T20 only and are not affected.
9. **Compatibility for saved one-day matches.** Every existing one-day save, export, tournament run and rain match stays V1 on `synthetic-alpha-01` for ever and replays byte for byte; a match never changes model. Exports of a calibrated one-day match need a new archive version (as `LC_ARCHIVE_V6_GAMEPLAY_MODEL` for T20) that an older build refuses. Fixtures written by `main` before the change (part-way one-day matches, tournaments and rain matches) must continue and re-export identically.
10. **Tests and CI.** Registry and pack-hash tests; generator tests that every existing model's vectors are unchanged; V1 and V2 set-up and rehydration tests; replay and determinism of a calibrated one-day match; save, export and import round trips for both versions; the frozen one-day fixtures (`fixtures:engine`, `npm run odi:rules`); projections (likely total, win chance) measured on the new model before its matches show them, as C8 did for T20; browser runs of a one-day exhibition; and, because it changes a model, a green full suite on the branch (`gh workflow run verify.yml --ref <branch>`) as well as `pr-gate` (owner decision 6, 2 December).

### 7a. Release record (3 December 2026, branch `stage-d/calibrated-odi-01-release`)

Owner decisions of 1 December (sections 1 and 2) and 3 December 2026 (sections 3 and 4). Items 1, 5, 6, 7 and 9 of the list above are done for exhibitions, and item 8's first step; item 2 (autopilot V2 wiring) and the rest of item 8 follow in the tournament pull request.

**Second step (3 December 2026, branch `stage-d/odi-tournament-rollout`, not merged).** Item 2 and item 8's tournament step: new one-day tournaments, tours and auctions are stored as `LC_TOURNAMENT_RUN_V3` and play every match on `calibrated-odi-01`, their computer-run fixtures with the one-day autopilot V2 ([ADR 046](../../decisions/ADR-046-GAMEPLAY-MODEL-ONE-DAY-TOURNAMENTS.md)). Tour and auction fixtures are roster one-day matches on the new `LC_ODI_ROSTER_SETUP_V3`, exported as `LC_ARCHIVE_V10_ODI_ROSTER_GAMEPLAY_MODEL`. Existing one-day runs stay on synthetic-alpha-01 with autopilot V1 and continue byte for byte (`tests/fixtures/odi-tournaments/main-2e2b98e/`). One-day rain, imported-roster and scenario matches remain later steps.

**What was released.** `calibrated-odi-01` = s4b-3, unchanged: skill `LC_CALIBRATED_ODI_SKILL_V1` (`3850495d...24807`), delivery `LC_CALIBRATED_ODI_DELIVERY_V1` (`dd576c8c...5f33c`), calibrated-t20-01's tactics V1, model hash `f2f9ac10...5d1157b8`. The registry checks at load that the components without manifests hash to s4b-3's `componentsSha256` (`cdafa8a6...539fe08d`). The generator reads the one-day phase keys and `runsPhaseBp`, `legalityBp` and `missRunsBp` only for a model registered with format ODI; no draw is added or reordered. New one-day exhibitions with the world's clubs use it through `LC_ODI_SETUP_V2`; exports of their matches are `LC_ARCHIVE_V9_ODI_GAMEPLAY_MODEL`, tied ones record `LC_ODI_SUPER_OVER_RECORD_V2`.

**Existing models byte-identical** (against main at `bbf6b0e`): T20 corpus, a one-day corpus of 300 matches (V1 autopilot, V2 autopilot and the captain on the 100 frozen seeds, `scripts/stage-d/d1-odi-identity.ts`), `vectors:check`, `probability:check`, `generator:check`, the fixture audits, and one-day files written by main (`tests/fixtures/calibrated-odi-01/main-bbf6b0e/`).

**Measurement of the frozen model** (committed `9c0f8f0` before any measurement). The registered model in the real engine, measurement seeds, 2,000 matches per arm (`d1-release-analysis.json`). Every record is identical to the research record of the same seed (`scripts/stage-d/d1-compare-records.ts`: 2,000 of 2,000 for the captain against `game/s4-captain`, 2,000 of 2,000 for autopilot V2 against `ap2/v2-s4`), so the figures are exactly those of [D1_STAGE4_ODI_CALIBRATION.md](D1_STAGE4_ODI_CALIBRATION.md) B2 and [D1_ODI_AUTOPILOT_V2.md](D1_ODI_AUTOPILOT_V2.md) B2:

| Arm | Within ±5%, train | Within ±5%, validation | Within ±5%, holdout |
| --- | --- | --- | --- |
| calibrated-odi-01, tactical captain | 25 of 41 | 20 of 41 | **17 of 41** |
| calibrated-odi-01, one-day autopilot V2 | 24 of 41 | 18 of 41 | **15 of 41** |

**The holdout read (once).** The 126 holdout matches (2025-01-01 to 2026-11-22; 118 counted first innings, 111 second) were read by `scripts/stage-d/d1-holdout-read.py` after the model was frozen and committed and after train and validation were measured, and analysed with the same code (`d1-release-holdout-analysis.json`, 200-replicate match bootstrap). Nothing was changed after the read. **Result: FAIL against the directive's ±5% band** (no pre-registered holdout criterion existed beyond that band; no criterion is marked passed). With the captain, first-innings totals 263.7 against 274.1 (-3.8%), runs SD, the percentiles, overs 1 to 40 run rates, first-innings wickets, the dot rate and overall chase success are within ±5%. The misses with the captain (24): death-overs run rate both innings (-9.8%, -12.1%), second-innings overs 1 to 10 (-12.2%), second-innings wickets (-10.2%), wicket shares overs 1 to 10 and 11 to 40 (-10.7%, +6.5%), fall of the first and fifth wicket (+8.2%, -8.7%), four, six and boundary rates (-10.2%, -26.2%, -13.4%), every extras rate (total -13.1%, wides -13.8%, no-balls -17.6%, byes -22.8%, leg-byes -7.0%), all-out rates (-7.0%, -15.4%), chases of 200 to 249 (+10.1%), 300 to 349 (+13.7%) and 350 and over (-57.6%, a small real sample: interval 0.14 to 0.57), and the three team-spread rows (runs-scored SD not measurable against a real value of 0; runs-conceded SD +38.5%; win-share SD +69.4%). Most of these continue the validation drift of stage 4 B4 (more sixes, boundaries, wides and late runs after 2022); the holdout's first-innings mean (274.1, interval 263.6 to 288.3) is above train (266.0). Autopilot V2 misses (26) are listed in the pull request.

## 8. Reproduce

On this branch, from the repository root, Node 22 and Python 3 (no packages needed):

```bash
python3 -I scripts/stage-d/d1-acquire.py --out /home/user/lcx-data/d1/odis_json.zip --manifest /home/user/lcx-data/d1/acquisition.json
python3 -I scripts/stage-d/d1-real-extract.py --archive /home/user/lcx-data/d1/odis_json.zip --manifest /home/user/lcx-data/d1/acquisition.json \
  --splits docs/pavilion/stage-d/d1-splits.json --out-dir /home/user/lcx-data/d1
# baseline and candidate, 2,000 matches each (10,000: change 2000 to 10000)
bash scripts/stage-d/d1-run-game.sh /home/user/lcx-data/d1/game/base-captain 2000 0
bash scripts/stage-d/d1-run-game.sh /home/user/lcx-data/d1/game/c3-captain 2000 0 --model=docs/pavilion/stage-d/fit/c3-pack.json
bash scripts/stage-d/d1-run-game.sh /home/user/lcx-data/d1/game/base-autopilot 1000 0 --driver=autopilot
bash scripts/stage-d/d1-run-game.sh /home/user/lcx-data/d1/game/c3-autopilot 1000 0 --model=docs/pavilion/stage-d/fit/c3-pack.json --driver=autopilot
# fitting: one candidate (n = 1 to 6 stage 1; add --stage=2 and the section 4c history for 7 to 10)
node --import tsx scripts/stage-d/d1-fit.ts step /home/user/lcx-data/d1/real-train.json docs/pavilion/stage-d/fit/c<n>-params.json <params>:<records>...
node --import tsx scripts/stage-d/d1-candidate.ts docs/pavilion/stage-d/fit/c<n>-params.json docs/pavilion/stage-d/fit/c<n>-pack.json
bash scripts/stage-d/d1-run-game.sh /home/user/lcx-data/d1/fit/c<n> 400 20 --model=docs/pavilion/stage-d/fit/c<n>-pack.json
node --import tsx scripts/stage-d/d1-fit.ts choose /home/user/lcx-data/d1/real-train.json /home/user/lcx-data/d1/real-validation.json <params>:<records>...
# analysis
node --import tsx scripts/stage-d/d1-analyse.ts --real-train /home/user/lcx-data/d1/real-train.json --real-validation /home/user/lcx-data/d1/real-validation.json \
  --game synthetic-alpha-01/captain=<base-captain records> --game calibrated-odi-01-c3/captain=<c3-captain records> \
  --game synthetic-alpha-01/autopilot=<base-autopilot records> --game calibrated-odi-01-c3/autopilot=<c3-autopilot records> --bootstrap=200 --out docs/pavilion/stage-d/d1-analysis.json
```

Every step is deterministic given the archive. Game record files and real record files stay outside the repository.

**Files in this repository:**
- `d1-splits.json`: match ids and dates per split, cohort rule, exclusion counts, archive and licence SHA-256;
- `d1-analysis.json`: every metric for both real splits (with bootstrap intervals) and the four game runs, and the gap rows;
- `fit/c<n>-params.json`, `fit/c<n>-pack.json`: every candidate's parameters and full components (research data, `registered: false`);
- `fit/candidates.json`, `fit/stage1-choice.json`, `fit/final-choice.json`: objective terms and the choice.

**Attribution.** Contains information from Cricsheet (https://cricsheet.org/), made available under the Open Data Commons Attribution License (ODC-By) 1.0, https://cricsheet.org/licensing/. Only derived aggregates and match identifiers are in this repository; no raw Cricsheet file is committed.

## 9. Verification

Linux container, Node 22, Python 3.13, `NODE_OPTIONS=--max-old-space-size=4096`. Code revision: commit `028eb79` plus this commit's test fix (one wrong expected value in `stage-d-odi-metrics.test.ts`, corrected to 1.5 extras per innings) and documents; no source file used by the commands below changed between the runs and the commit.

| Command | Result |
| --- | --- |
| `npx tsc -b` (first, on `dba73c1`, and again on `028eb79`) | PASS (exit 0) |
| `npm run typecheck` (includes `scripts/**` and `tests/**`) | PASS (exit 0) |
| `npm run lint` | PASS (exit 0) |
| `npx vitest run --maxWorkers=2 tests/unit/stage-d-odi-metrics.test.ts tests/unit/stage-d-odi-research-generator.test.ts tests/unit/odi-match.test.ts tests/unit/generator.test.ts tests/unit/stage-c-calibrated-model.test.ts` | First run FAIL (exit 1): my own test expected 2 extras per innings where the fabricated match has 1.5 (a test error, not a code error). After the fix: PASS (exit 0; 5 files, 60 tests) |
| `python3 -m unittest discover -s tests -p test_d1_real_extract.py` | PASS (4 tests) |
| `npx vitest run --maxWorkers=2` (whole unit suite, fresh worktree, two other agents loading the machine) | FAIL (exit 1): 172 of 175 files, 1,463 of 1,468 tests passed. The 5 failures: two timeouts and one follow-on error in `player-lifecycle-stage3.test.ts` and `rollout-careers-v7.test.ts`, and the two `windows-launcher.test.ts` tests that need a built web app |
| `npx vitest run --maxWorkers=2 tests/unit/player-lifecycle-stage3.test.ts tests/unit/rollout-careers-v7.test.ts` | PASS (exit 0; 14 tests) on a quieter machine |
| `npx vite build --config apps/web/vite.config.ts`, then `npx vitest run --maxWorkers=2 tests/unit/windows-launcher.test.ts` | PASS (both exit 0; 4 tests) |
| Harness identity: `research-identity` against `synthetic-alpha-01`, 10 matches, and the unit test above | PASS: identical records and deliveries |
| `git diff dba73c1 --name-only` outside `docs/pavilion/stage-d/`, `scripts/stage-d/`, `tests/unit/stage-d-*`, `tests/fixtures/stage-d/`, `tests/test_d1_real_extract.py` | none: no game, engine, generator, pack, registry, schema, fixture or persisted-format file changed |
| `npm run verify:09:core`, schema, vector and fixture checks, browser suites | NOT RUN: no file they cover changed |

## 10. Questions for the owner

1. **Cohort.** Full-member men's ODIs from 5 July 2015, as for T20. Is that the reference, or should the one-day target follow the T20 decision to aim batting at the upper end of the real range?
2. **Next fit.** May a stage 3 fit the overs 1 to 10 bowled and lbw term by bisection (c3 otherwise unchanged), followed by one-day run values and a one-day legality component for extras?
3. **Team spread.** Should the one-day spread across the fictional clubs aim at real full-member spread, or stay narrower by design?
4. **Holdout.** The 2025 to 2026 ODI holdout (126 matches) is untouched. It should be read once, for the final candidate, at your instruction.
