# Stage D slice D1: the one-day model against real men's ODI cricket (research only)

**Status: research only.** Nothing here changes the game. `synthetic-alpha-01`, the one-day engine (`packages/simulation/src/odi-match.ts`), the generator, the probability packs, the model registry, every default, every persisted format and all game behaviour are unchanged. The candidate `calibrated-odi-01` exists only as research data (`docs/pavilion/stage-d/fit/*.json`) and research scripts (`scripts/stage-d/`); it is not registered and no game path can reach it. No criterion is marked passed: the owner accepts tolerances and measurements. The one-day holdout defined here (section 1) was not read.

**Authority.** Owner directive, Priority 0 item 2 ("ODI first"): measure and close the gap between the game's one-day model and real men's ODI cricket.

RESULTS_PLACEHOLDER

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

