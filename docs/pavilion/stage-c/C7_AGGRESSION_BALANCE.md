# Stage C slice C7: aggression balance, `calibrated-t20-03`

**Status.** Built and measured on branch `stage-c/aggression-balance` (based on pull request #196). `calibrated-t20-03` is a new, separately versioned T20 model. It met the three goals set for this slice (section 6), so it is registered as a gameplay model and is now the model that new T20 games use (`GAMEPLAY_T20_MODEL_ID`). No screen, career, tournament or off-screen fixture uses the V2 set-up path yet (see `docs/GAMEPLAY_MODEL_V2_2026-11-29.md`, "Rollout"), so no player sees a change from this pull request. No owner gate is marked passed. The final holdout (30 August 2025 onward) was not read.

## 1. Why

**Owner decision, 29 November 2026.** New T20 games switch to the calibrated model; the owner then approved this order: fix the aggression balance before quick match and scenarios use the calibrated model.

**The defect.** `docs/pavilion/BATTING_POLICY_V3.md` section 5 (tactical validation, `calibrated-t20-01`, captain V6, 200 matches) shows the captain winning only 45.4% (38.6 to 52.4) of decided matches against a side that bats at aggression 4 on every ball. All-out attack was not shown to be worse than sensible captaincy. In real T20, slogging from the first ball should lose. (An earlier record read the blocking row, 92.4%, as the slogging row; `docs/GAMEPLAY_MODEL_V2_2026-11-29.md` is corrected in this pull request.)

At 1,000 matches (section 4b) the defect is sharper: on `calibrated-t20-01` permanent aggression 4 **beats** the captain. The captain wins 43.5% (40.4 to 46.6) of decided matches; the interval is wholly below 50%.

## 2. What aggression should cost in T20 (cricket reasoning)

- Aggression is a trade: more boundaries and fewer dots, paid for in wickets. A wicket costs a side the runs the dismissed batter would still have made and exposes a weaker batter, so the trade is only worth making when the runs gained outweigh the wickets lost.
- The price should rise steeply at the top level. A full slog is hit in the air more often and mistimed more often than a firm attacking stroke, and most mistimed lofted strokes go up rather than along the ground.
- It should be dearest early in the innings: batters are not set, the new ball moves and bounces more, and the side has the most overs left in which a wicket's lost runs would have been scored. Teams therefore attack the powerplay with calculated strokes into the gaps over the infield, and keep the full slog for the death, when few balls remain for a wicket to cost.
- It should be dearer against good bowling: accurate, varied bowling punishes a premeditated slog.

**The real yardstick.** Cricsheet does not record a batter's intent, so no real ball can be labelled by aggression level. The repository's only real yardstick for the price of attacking is the middle-to-death phase comparison of full-member men's T20 internationals, first innings, calibration split (`scripts/stage-c/c4-analyse.py`, recorded in `docs/pavilion/stage-c/c6/delivery-v6-01.json`, `real.*.middleToDeathWicketsPerRun`): moving from middle-overs batting to death-overs batting buys extra runs at **0.126** extra wickets per extra run a ball in the fit period (to 2023-08-31) and **0.155** in the selection period (2023-09-01 to 2025-08-24). It is confounded (set batters, fewer balls left, bowlers' plans), as C4 and C5 said; it is used here as a bound on the price of attacking, not as a fit target for any other term.

**Mapping to the game.** [Inference] The game's captain V6 bats the first-innings middle overs mostly at aggression 2 and the first-innings death mostly at aggression 4 (`summary-paired.json`, aggression shares; `BATTING_POLICY_V3.md` section 4a). So the real middle-to-death comparison corresponds in the game to the step from aggression 2 to 4. The 3-to-4 step is also reported. This mapping was chosen after the first three candidates had been measured (section 5), with their tactical-validation results in view; it is a judgement made with knowledge of those results.

## 3. The cause (measured on `calibrated-t20-01`)

**Files.** Forced-aggression runs from the C6 record (`/home/user/lcx-data/c6/m01/f-{0..4}.json`, `scripts/stage-c/c4-delivery-balls.ts <out> 2 0 --aggression=k --captain=V6`, 200 matches each, both sides held at level k). Analysis: `scripts/stage-c/c7-aggression-steps.py` (new), output `c7/aggression-steps.json`. First innings; each level's own balls in the file forced to it; 95% match-bootstrap intervals.

**What each level buys and costs, first innings** (runs an over / wickets per 100 legal balls / caught per 100):

| Phase | Aggression 0 | 1 | 2 | 3 | 4 |
| --- | --- | --- | --- | --- | --- |
| Powerplay (overs 1 to 6) | 3.96 / 1.99 / 0.94 | 5.09 / 2.82 / 1.59 | 6.40 / 3.50 / 2.15 | 8.44 / 5.61 / 3.35 | **10.32 / 7.85 / 4.93** |
| Middle (7 to 15) | 5.50 / 1.85 / 0.89 | 6.52 / 2.55 / 1.38 | 7.64 / 3.85 / 2.33 | 8.97 / 6.12 / 3.79 | 9.77 / 8.97 / 5.75 |
| Death (16 to 20) | 4.60 / 1.68 / 1.28 | 5.58 / 2.81 / 2.28 | 6.69 / 4.41 / 3.73 | 8.37 / 6.83 / 5.74 | 9.69 / 10.40 / 8.48 |

Real first innings, fit / selection (C6 record): powerplay 7.68 / 8.30 runs an over and 4.24 / 4.79 wickets per 100 balls; death 9.75 / 9.84 and 8.87 (fit, legal balls).

**Price of attacking: extra wickets a ball for each extra run a ball.**

| Phase | Step 2 to 4 | Step 3 to 4 | Real middle to death |
| --- | --- | --- | --- |
| Powerplay | **0.067 (0.050 to 0.087)** | 0.072 (0.039 to 0.121) | 0.126 (fit), 0.155 (selection) |
| Middle | 0.144 (0.111 to 0.191) | 0.215 (0.117 to 0.501) | |
| Death | 0.120 (0.089 to 0.165) | 0.162 (0.089 to 0.313) | |

**Reading.**
- In the middle and death overs, the price of going to aggression 4 is about the real price: both intervals for the 2-to-4 step contain the fit value.
- In the powerplay it is about half the real price, and the interval lies wholly below 0.126. At aggression 4 the powerplay yields 10.32 runs an over, more than real death overs (9.75), for 7.85 wickets per 100 balls, fewer than real death overs (8.87).
- Whole innings at forced aggression 4 score 166.5 runs, more than forced aggression 3 (164.3) and more than the captain's 160.8, although 59% of them are all out. So a side that slogs from ball one outscores sensible captaincy, and the cheap powerplay slog is where the runs come from.
- Which terms make it cheap. In delivery V2 the aerial contact share rises 4,500 bp of logit per level (synthetic-alpha-01's term, kept), while the "skied slog" term adds only 300 bp a level to the chance that a covered aerial shot becomes a catch chance, the same in every phase. [Inference] With only two boundary riders in the engine's default powerplay field, most lofted shots are uncovered or only half covered, so the extra aerial shots turn into boundaries far more often than catches. The dismissal mix by level (caught per 100 balls 2.15, 3.35, 4.93 at levels 2, 3, 4 in the powerplay) shows the catch risk rising only gently. The other aggression terms (misses and edges, run outs, stumping, the spread-field term) are the same in every phase, and the middle and death steps already match the real price. The low powerplay price is therefore the catch risk of the full slog against a field with few deep fielders; nothing in the model makes the slog itself riskier early in the innings.

## 4. The change: `calibrated-t20-03`

### 4a. The model

| Component | Pack | Hash |
| --- | --- | --- |
| Skill | `LC_CALIBRATED_T20_SKILL_V5`, `calibrated-t20-01`'s, shared unchanged | `07949faa...` |
| Delivery | **`LC_CALIBRATED_T20_DELIVERY_V4`** (`packages/data/src/calibrated-t20-03-delivery-pack.ts`): every delivery V2 value, copied by construction, plus one field | `5cc9e04d2f3df5db81a0ce935a7fc59c71ce8b73a21ee114b722bb14e2e056ec` |
| Tactics | `LC_CALIBRATED_T20_TACTICS_V1`, shared unchanged | `006d7af8...` |
| Model | SHA-256 of `{ deliveryPackSha256, skillPackSha256, tacticsPackSha256 }` | `520d635a602fff7ba01eb43469d2dc6d14ef9e455bfde312277ba179bca56ca6` |

**The one new term,** `catchOpportunityTopAggressionPhaseBp = { T20_EARLY: 2300, T20_MIDDLE: 0, T20_LATE: 0 }`: added to the chance that a covered aerial shot becomes a catch chance, for each aggression level above 3, so only at aggression 4 (`generator.ts`, the existing catch-chance branch; clamped to 0 to 10,000 as before). In the powerplay the full slog's catch chance rises from 2,400 to 4,700 bp of the covering fielder's coverage. No run or result multiplier; no outcome is forced; no new random draw.

**Why this term.** It is the smallest change that acts on the cause: it is on the branch the cause runs through (skied slogs), it acts only at the top level (aggression 0 to 3 play exactly as in `calibrated-t20-01`, unit-tested), and only in the phase whose price was out of line. Middle and death are 0 because their price already matches (section 3).

**Why 2,300.** Rule: make the powerplay 2-to-4 step cost the real fit-period rate. Three candidates were measured (200 matches each, forced aggression 4 and the all-out experiment; `c7/candidates.json`, `scripts/stage-c/c7-candidates.py`):

| Powerplay term (bp) | Powerplay aggression 4: runs an over / wickets per 100 | Step 2 to 4 | Step 3 to 4 | All-out experiment, captain's share of decided |
| ---: | --- | ---: | ---: | --- |
| 0 (`calibrated-t20-01`) | 10.32 / 7.85 | 0.067 | 0.072 | 45.4% (38.6 to 52.4) |
| 1,200 | 10.05 / 9.34 | 0.096 | 0.139 | 53.8% (46.8 to 60.7) |
| **2,300 (chosen)** | **9.78 / 10.76** | **0.129** | 0.231 | **57.8% (50.7 to 64.6)** |
| 2,400 | 9.74 / 10.93 | 0.133 | 0.245 | 58.3% (51.3 to 65.1) |
| 3,600 | 9.45 / 12.51 | 0.177 | 0.409 | 65.3% (58.3 to 71.7) |

Linear interpolation between 1,200 and 2,400 to 0.13 (the fit value 0.126, rounded to two places) gives 2,290, rounded to 2,300; 2,300 was then pinned and measured in full. [Inference] Interpolating to 0.126 exactly would give about 2,170; the difference is inside the sampling noise of the step (its interval at 2,300 is 0.101 to 0.166). Note that the 1,200 candidate already brings the 3-to-4 step to the real rate, but leaves the all-out experiment undecided; the 2-to-4 mapping (section 2) is what sets 2,300.

**Against good bowling.** [Inference] Not added. The existing skill terms (bowler control on a miss, a dot and a boundary; variation on aerial shots and edges) act at every aggression level, so a slog against a good bowler already does worse than against a weak one. A term that makes the slog's extra risk grow with bowler skill would need a real yardstick that Cricsheet cannot give (no intent, no ball tracking). Left as remaining work (section 8).

### 4b. Measured effect on aggression (`c7/aggression-steps.json`)

| Phase | Step 2 to 4, `-01` | Step 2 to 4, `-03` | Real |
| --- | --- | --- | --- |
| Powerplay | 0.067 (0.050 to 0.087) | **0.129 (0.101 to 0.166)** | 0.126 / 0.155 |
| Middle | 0.144 (0.111 to 0.191) | 0.167 (0.126 to 0.231) | |
| Death | 0.120 (0.089 to 0.165) | 0.129 (0.095 to 0.180) | |

Forced whole innings (first innings, 200 matches): aggression 3 scores 164.3 runs and 7.01 wickets in both models; aggression 4 scores 166.5 and 8.90 wickets (59.0% all out) under `-01`, **153.7 and 9.17 (66.5% all out)** under `-03`. Full attack now costs runs against level 3 instead of buying them. Middle and death changes at aggression 4 come only through who is batting after more powerplay wickets (the term there is 0). Aggression 0 to 3 are identical in both models.

## 5. Tactical validation (`scripts/pavilion-tactical-validation.ts --model=<m> --captain=V6`; captain's share of decided matches, 95% Wilson interval; paired run difference per innings, 95% interval)

### 5a. All 11 experiments, 200 matches each (the repository's usual design)

Before: `docs/pavilion/batting-policy-v3/tactical-validation-v6-calibrated.json` (reproduced on this branch for the all-out experiment: 89 wins to 107, identical). After: `c7/tactical-validation-v6-03.json`.

| Experiment (poor side) | `calibrated-t20-01` | **`calibrated-t20-03`** |
| --- | --- | --- |
| Weakest eleven | 85.8% (80.2 to 90.0); +21.8 (16.3 to 27.2) | 86.3% (80.8 to 90.4); +27.2 (20.5 to 34.0) |
| Old selection rule | 86.3% (80.7 to 90.5); +20.6 (15.7 to 25.5) | 86.3% (80.7 to 90.5); +21.4 (16.4 to 26.5) |
| Batting order reversed | 80.4% (74.3 to 85.4); +17.1 (12.5 to 21.8) | 80.4% (74.3 to 85.4); +18.7 (13.7 to 23.7) |
| **Aggression 4 every ball** | 45.4% (38.6 to 52.4); -1.9 (-7.4 to 3.6) | **57.8% (50.7 to 64.6); +7.5 (1.3 to 13.6)** |
| Aggression 0 every ball | 92.4% (87.8 to 95.3); +33.4 (27.3 to 39.5) | 92.4% (87.8 to 95.3); +33.4 (27.3 to 39.5) |
| Weakest bowler first | 65.7% (58.8 to 71.9); +13.3 (8.2 to 18.4) | 66.3% (59.5 to 72.5); +15.7 (9.6 to 21.8) |
| Full length, maximum effort | 53.2% (46.1 to 60.1); +1.1 (-3.7 to 6.0) | 52.1% (45.0 to 59.1); +0.8 (-5.2 to 6.7) |
| Good length throughout | 52.6% (45.6 to 59.5); -0.1 (-4.8 to 4.7) | 52.1% (45.0 to 59.0); +1.0 (-4.9 to 6.9) |
| Maximum effort throughout | 54.0% (46.9 to 60.9); +0.7 (-4.1 to 5.5) | 53.7% (46.6 to 60.6); +1.3 (-4.6 to 7.2) |
| Conserve effort throughout | 48.1% (41.1 to 55.2); +0.8 (-4.0 to 5.5) | 47.1% (40.2 to 54.2); -0.8 (-6.8 to 5.1) |
| Two-slip field all innings | 65.1% (58.0 to 71.5); +9.2 (3.9 to 14.5) | 64.2% (57.2 to 70.7); +10.8 (4.1 to 17.4) |

### 5b. The two aggression experiments, 1,000 matches each (`--repeats=5`: the corpus five times, repeat r > 0 with seeds suffixed `-c1r<r>`; files `c7/calibrated-t20-0{1,3}-aggression-*-r5.json`)

| Experiment | `calibrated-t20-01` | **`calibrated-t20-03`** |
| --- | --- | --- |
| Aggression 4 every ball | 424 to 551 (25 tied or no result): **43.5% (40.4 to 46.6)**; -2.3 (-5.1 to 0.5) | 529 to 445 (26): **54.3% (51.2 to 57.4)**; +5.0 (1.8 to 8.2) |
| Aggression 0 every ball | 892 to 90 (18): 90.8% (88.9 to 92.5); +33.4 (30.6 to 36.1) | 892 to 90 (18): 90.8% (88.9 to 92.5); +33.4 (30.6 to 36.1) |

**Reading.**
- Permanent maximum aggression now measurably loses to the captain at both sample sizes; under `calibrated-t20-01` it measurably wins at 1,000 matches.
- The margin is modest: about 54 to 58% of decided matches and 5 to 7.5 runs an innings. [Inference] That suits a game: all-out attack is a clear mistake, not a hopeless one, and it can still win when the other side collapses.
- Blocking, selection, batting order, bowler choice and the field still decide matches, each within the `-01` interval of the same experiment. The bowling-plan experiments are still even contests, as before.
- The blocking results are identical in both models, at 200 and 1,000 matches. [Inference] Against a blocking side the captain's chase target is low, so it never bats at aggression 4 in a chase's powerplay, and nothing else differs.
- The selection experiments' run differences grew a little (weakest eleven +27.2 against +21.8, intervals overlapping). [Inference] A weak side chasing a big total bats at 4 in the powerplay more often, which now costs it more.

## 6. Calibration gates (calibration split only; the holdout was not read)

**Method,** as the C5 re-measure and C6 records: captain V6 on both sides, per-delivery harness, suggested elevens, the frozen 100-seed corpus with repeats 0 to 19 (2,000 matches): `c1-game-balls.ts` and `c4-delivery-balls.ts`; `c1-analyse.py` (match bootstrap), `c2-report.py`, `c3-per-point-gate.py --sign-range` (dose under V6), `c4-analyse.py`, `c6-summary.py` (paired by match), `c6-objective.py`, `c5-adjusted-quick.py` (fit and selection periods). `calibrated-t20-01` is #172's own files (`/home/user/lcx-data/bat3/v6/`), as in C6. Every real figure comes from `/home/user/lcx-data/c1-real-calibration-balls.json` (dates to 2025-08-24) or files already derived from it.

### 6a. First innings: identical

Captain V6 never bats at aggression 4 in a first innings's powerplay, so every first innings in the 2,000 matches is ball for ball the same under both models (`c7/summary-paired.json`: every first-innings figure, change 0.0 with interval 0.0 to 0.0). So every first-innings gate of the C5 and C6 records (runs 160.8, wickets 6.97, phase run and wicket rates, dots, fours and sixes, dismissal kinds by phase, the spread of totals) is unchanged. Only second innings change: in 552 of the 2,000 matches the chasing captain bats at aggression 4 in the powerplay (as under `-01`).

### 6b. The 8 adjusted gates, whole calibration split (`c7/report-v6-03.json`; `-01` from `batting-policy-v3/report-v6.json`)

| Effect | Real range | `calibrated-t20-01` | `calibrated-t20-03` |
| --- | --- | --- | --- |
| Batter runs | 1.388 to 1.447 | 1.347 FAIL | 1.357 FAIL (nearer) |
| Batter boundary | 1.684 to 1.816 | 1.632 FAIL | 1.651 FAIL (nearer) |
| Batter non-dot | 1.226 to 1.266 | 1.236 PASS | 1.243 PASS |
| Batter dismissal | 0.666 to 1.000 | 0.810 PASS | 0.773 PASS |
| Bowler runs | 0.766 to 0.802 | 0.780 PASS | 0.776 PASS |
| Bowler boundary | 0.614 to 0.681 | 0.654 PASS | 0.651 PASS |
| Bowler non-dot | 0.841 to 0.865 | 0.851 PASS | 0.848 PASS |
| Bowler dismissal | 1.000 to 1.364 | 1.149 PASS | 1.163 PASS |
| **Total** | | **6 of 8** | **6 of 8** |

Batter dismissal intervals (`cal-analysis.json`, 95%): `-01` 0.784 to 0.842, `-03` 0.748 to 0.802.

### 6c. By period (`c5-adjusted-quick.py`, point values; `c7/adjusted-*.json`)

| Period | `calibrated-t20-01` | `calibrated-t20-03` |
| --- | --- | --- |
| Fit (to 2023-08-31) | 8 of 8 | 8 of 8 |
| Selection (2023-09-01 to 2025-08-24) | 6 of 8 (fails batter runs, batter boundary) | **5 of 8** (also fails batter dismissal 0.773 against 0.789 to 1.000) |

**Independent replicate** (the C6 fitting seeds, corpus repeats 20 to 27, 800 matches per model, used by no other measurement here; `c7/replicate/`):

| Period | `calibrated-t20-01` | `calibrated-t20-03` |
| --- | --- | --- |
| Fit | 8 of 8 | 8 of 8 |
| Selection | 5 of 8 (fails batter runs, bowler runs, bowler non-dot) | 6 of 8 (fails batter runs, bowler non-dot) |
| Batter dismissal ratio | 0.839 | 0.790 (inside 0.789 to 1.000) |

**Reading.** The selection-period count moves by one in opposite directions in the two samples, so it is within sampling noise. But the batter dismissal ratio is lower under `-03` in both samples, by 0.037 and 0.049. [Inference] That shift is probably real: it comes only from second innings in which the chasing captain bats at 4 in the powerplay, and the mechanism through which more powerplay catches lower the adjusted top-to-bottom dismissal ratio was not traced. It stays inside the whole-split range (0.666 to 1.000) and the fit-period range, and sits at the lower edge of the selection-period range.

### 6d. Other gates

| Gate | `calibrated-t20-01` | `calibrated-t20-03` |
| --- | --- | --- |
| C6 objective J, fit period (`c6-objective.py`; lower is better) | 189.1 | **183.0** |
| C6 objective J, selection period | 136.8 | **135.4** |
| Per-point sign and range rule (`c3-per-point-gate.py --sign-range`, dose under V6) | 9 of 9 PASS; 2 of 8 inside the C3 range | 9 of 9 PASS; 2 of 8 inside |
| Raw criterion 1 (`c2-report.py`) | 1 PASS, 5 UNCLEAR, 3 FAIL | 1 PASS, 5 UNCLEAR, 3 FAIL (same verdicts) |
| Specialisation (average, strike rate, economy ratios) | FAIL, PASS, PASS (0.78, 1.06, 1.04) | FAIL, PASS, PASS (0.77, 1.07, 1.05) |
| Dose first-innings runs (six conditions) | as `bat3/dose` | identical |

## 7. Are the goals met, and does it go live?

1. **Aggression 4 every ball measurably loses:** 57.8% (50.7 to 64.6) at 200 matches and 54.3% (51.2 to 57.4) at 1,000 matches, both wholly above 50%. **Met.**
2. **Aggression 0 every ball still clearly loses** (92.4%, 87.8 to 95.3; 90.8% at 1,000), and the weakest eleven (86.3%), old selection rule (86.3%) and reversed batting order (80.4%) keep good management winning, all with intervals wholly above 50%. **Met.**
3. **Calibration not made worse:** whole split 6 of 8 with the same two failures, both nearer their ranges; fit period 8 of 8; first innings identical; objective J lower in both periods; per-point, raw criterion and specialisation verdicts unchanged. The one adverse movement is the batter dismissal ratio (section 6c), which leaves the selection-period range in one of two samples. **Met, with that caveat stated for the owner.**

**So `calibrated-t20-03` is registered with `gameplay: true`, and `GAMEPLAY_T20_MODEL_ID` and `GAMEPLAY_T20_MODEL_HASH` now name it** (`packages/simulation/src/model-registry.ts`). Reason: the owner ordered the aggression balance fixed before quick match and scenarios use the calibrated model, and `calibrated-t20-01` fails that test while `-03` passes it with the calibration held.

`calibrated-t20-01` stays registered with `gameplay: true`, unchanged, so a V2 request or save that names it behaves exactly as before (unit-tested). [Inference] No such save exists yet, because no player path builds V2 requests; keeping it costs nothing and avoids changing an existing id's behaviour.

## 8. What remains

- **Bowling quality.** The slog's extra risk does not grow with the bowler's skill (section 4a). It needs a yardstick Cricsheet cannot give.
- **The batter dismissal ratio** moved down by about 0.04 in two samples (section 6c). Trace the mechanism, or measure on a larger sample, before the holdout evaluation.
- **The captain.** Captain V6 is unchanged. Under `-03` its own chase sometimes bats at 4 in the powerplay (552 of 2,000 matches), which now costs more. A captain that knows the new price might chase better; not attempted here.
- **Still failing from earlier records:** batter runs and batter boundary ratios (too flat), death catches and boundary mix, powerplay dots and wickets (C5, C6 and `BATTING_POLICY_V3.md` sections 8 and 9). This slice did not touch them. `calibrated-t20-02`'s fixes for those are not in `-03`.
- **Rollout,** as `docs/GAMEPLAY_MODEL_V2_2026-11-29.md`: the web controller, the archive and save pins in `apps/web/src/match/protocol.ts`, model labels, and the browser suites. Then careers.
- **Holdout.** The single A5 holdout evaluation runs once, on the owner's instruction only.

## 9. Compatibility

- **Unchanged:** `synthetic-alpha-01`, `calibrated-t20-01` (skill `07949faa...`, delivery `2ea31526...`, tactics `006d7af8...`, model `64e09b4b...`) and `calibrated-t20-02` (model `be97f9a9...`): packs, hashes, manifests and registry entries, except that `-01` and `-02` gain nothing and lose nothing. Unit-tested (`tests/unit/stage-c-calibrated-03-model.test.ts`).
- **Generator.** The new term is read only when a delivery pack has the field, which only `calibrated-t20-03`'s has. The frozen engines, random stream, rules and probability tables are unchanged; no draw address was added.
- **Formats.** No persisted schema changed. The five in-memory request and context schemas (`GenerateDeliveryRequestSchema`, `NormaliseCategoriesRequestSchema`, `ProbabilityContextSchema`, `ProbabilityRequestSchema`, `SampleCategoryRequestSchema`) list the new id in their model-id enum, as C2 and C6 did. A V2 set-up records the model in `setup.modelId` and `versions.model`, free ids. Set-up version `LC_T20_SETUP_V2` is #196's; nothing new is versioned.
- **Inventory.** `tests/fixtures/t20/current-inventory.json` regenerated with `scripts/generate-t20-inventory.mjs LC_T20_INVENTORY_REFRESH_2026_11_29_C7` (commit `b251b73`). The only changes are the five widened schemas' hashes, the id and the commit; 411 schemas, as before. `scripts/check-pass07b-inventory.mjs`'s note on superseded Pass 07A entries names C7.
- **Scripts.** `pavilion-tactical-validation.ts` gains `--repeats` and `--first-repeat`; with the defaults its output is unchanged (the all-out experiment on `calibrated-t20-01` reproduced its committed result exactly). The research scripts accept `--model=calibrated-t20-03`. New: `scripts/stage-c/c7-pin-packs.ts`, `c7-aggression-steps.py`, `c7-candidates.py`.

## 10. Commands, revisions and results

**Revisions.** Model code committed at `a0f66a1` (term 2,300 pinned) before the main measurement. Candidates 1,200, 2,400 and 3,600 ran on the same code with only the term changed and re-pinned (`c7-pin-packs.ts --write`, then `npx tsc -b`). Every measurement in sections 4b to 6 ran on `a0f66a1` builds with the term at 2,300 (model hash `520d635a...`); the commit after it (`b251b73`) changed the registry's gameplay flag, comments, tests and scripts only, not the pack values. Linux container, 4 cores, Node 22. Raw files in the untracked folder `/home/user/lcx-aggr/.c7/` (job lists `jobs-*.txt`, exit codes and times `exits.log`, analysis `analyse.sh` and `analyse-exits.log`); not committed.

| Command | Result |
| --- | --- |
| `node --import tsx scripts/pavilion-tactical-validation.ts <out> aggression-all-out --model=calibrated-t20-01` (reproduction) | PASS (exit 0; 89 to 107, identical to the committed V6 result) |
| `node --import tsx scripts/stage-c/c4-delivery-balls.ts <out> 2 0 --aggression=4 --model=calibrated-t20-03 --captain=V6` and the all-out experiment, terms 1,200, 2,400, 3,600 | PASS (exit 0, 6 jobs) |
| `node --import tsx scripts/stage-c/c1-game-balls.ts .c7/m03/cal-balls-$k.json 5 $((k*5)) --model=calibrated-t20-03 --captain=V6` (k = 0 to 3) | PASS (exit 0 each; 265 to 271 s) |
| `node --import tsx scripts/stage-c/c4-delivery-balls.ts .c7/m03/g-$k.json 5 $((k*5)) --model=calibrated-t20-03 --captain=V6` (k = 0 to 3) | PASS (exit 0 each) |
| `node --import tsx scripts/pavilion-tactical-validation.ts .c7/m03/tv/calibrated-t20-03-<e>.json <e> --model=calibrated-t20-03 --captain=V6` (11 experiments) | PASS (exit 0 each) |
| `node --import tsx scripts/stage-c/c4-delivery-balls.ts .c7/m03/f-$a.json 2 0 --aggression=$a --model=calibrated-t20-03 --captain=V6` (a = 0 to 4) | PASS (exit 0 each) |
| `... pavilion-tactical-validation.ts <out> aggression-{all-out,blocking} --model=calibrated-t20-0{1,3} --captain=V6 --repeats=5` | PASS (exit 0, 4 jobs; 479 to 525 s) |
| `bash scripts/stage-c/c2-dose.sh .c7/m03/dose calibrated-t20-03` | PASS (exit 0) |
| `bash .c7/analyse.sh` (`c1-analyse.py`, `c2-report.py --calibrated-label calibrated-t20-03`, `c3-per-point-gate.py --model calibrated-t20-03 --sign-range`, `c4-analyse.py`, `c6-summary.py`, `c6-objective.py`, `c5-adjusted-quick.py` fit and selection for both models, `c7-aggression-steps.py`) | PASS (exit 0, all 12 steps) |
| `node --import tsx scripts/stage-c/c1-game-balls.ts .c7/rep/r0{1,3}-{a,b}.json 4 {20,24} --model=calibrated-t20-0{1,3} --captain=V6`, then `c5-adjusted-quick.py` | PASS (exit 0, 4 jobs and 4 analyses) |
| `python3 -I scripts/stage-c/c7-candidates.py ... --out docs/pavilion/stage-c/c7/candidates.json` | PASS (exit 0) |

The repository checks (`tsc`, typecheck, lint, schemas, corpus, fixtures, probability, generator, vectors, inventory, unit tests, merge-tree) are recorded with their revision in the pull request description.

**Attribution.** Contains information from Cricsheet (https://cricsheet.org/), made available under the Open Data Commons Attribution License (ODC-By) 1.0, https://cricsheet.org/licensing/. Only derived aggregates are committed.
