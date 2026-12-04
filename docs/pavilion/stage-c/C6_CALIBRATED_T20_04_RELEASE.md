# Stage C: release of `calibrated-t20-04`

**Status.** Built on branch `stage-c/calibrated-t20-04-release` from main at `d3d1287`. Decision record: [ADR 048](../../decisions/ADR-048-GAMEPLAY-MODEL-T20-04.md). Research record: [C6_CALIBRATED_T20_04_ROUND4.md](C6_CALIBRATED_T20_04_ROUND4.md). The owner accepted A1, A2 and A3 failing on train on 4 December 2026 ([record](../../decisions/OWNER_DECISIONS_2026-12-04.md), section 1, option b). No owner gate is marked passed and no criterion is described as passed that did not pass.

## 1. What is released

`calibrated-t20-04` is the round 4 final candidate `calibrated-t20-04-c4`: refit c0 (`calibrated-t20-03`'s skill V5, delivery V4 and tactics V1, unchanged), field contract 02 (the field set for the batter on strike), spell predictability k = 1,400 bp a ball, at most 5, for yorkers and short balls, and the line channel (OFF: edge +3,000, pad -1,000, bowled +2,000, lbw +1,000, four +1,500; LEG fixed as in round 1: pad +1,000, aerial +500, four -1,000). No slower ball. Model hash `94f175612ff1e837ad2a92a8cce1acc3c24b6868b10e770efee6e85848202a1b`.

It is used for new standalone T20 exhibitions with the world's clubs (Quick match, Guided first match, custom T20 matches) and their super overs. Everything else keeps the model it has (ADR 048, "Which matches").

## 2. Reproduction: the released model is the research candidate

| Check | Command | Result |
| --- | --- | --- |
| Unit, sample of round 4's measurement matches: baseline (cases 0, 7, 42 at repeats 0, 3, 9), off line (case 3, repeat 1), leg line (case 11, repeat 2), death yorkers all (case 5, repeat 0) and none (case 19, repeat 4), each directive on each side; ball rows, recorded deliveries, result and commands equal the research harness's | `npx vitest run tests/unit/calibrated-t20-04-release.test.ts --maxWorkers=2` | PASS (10 tests) |
| Corpus, all 1,000 baseline measurement matches (repeats 0 to 9, captain V6 on both sides), played on the released path from `LC_T20_SETUP_V3` set-ups and compared column for column with round 4's research ball file (`cand-balls.json`) | `node --import tsx scripts/stage-c/t2004/t2004-release.ts /home/user/lcx-data/t2004rel/release-balls.json --repeats=10 --compare=/home/user/lcx-data/t2004r4/raw/cand-balls.json` | PASS: identical, 1,000 matches, 230,197 ball rows, exit 0 |

The released path uses no research code: every command goes through `executeT20Command`, and every ball through the engine's own `generateDelivery` with the registered model. The released ball file is the game side of the holdout read below (section 4).

## 3. Every miss (from round 4, unchanged by the release)

1. A1 (train): FAIL. 6 of 32 metrics within ±5%, against 9 for `calibrated-t20-03`; powerplay four %, powerplay lbw, middle dot % and death wickets leave the band.
2. A2 (validation): FAIL. 7 of 32 within ±5%, against 6 for `-03`; middle dot % and first-innings runs leave the band.
3. A3 (train): FAIL. 6 of 8 adjusted ratios inside their ranges, against 8 for `-03`; bowler runs (0.753) and bowler non-dot (0.828) fall below. Validation: 7 of 8, against 5.
4. The joint refit found no eligible candidate in ten steps; c0 was chosen (fallback 2).
5. The fit is not converged: `TP` oscillated, and one step (c6) sent fit J to 371.1.
6. A6 (off stump) passes narrowly: -0.004 match points (-0.023 to +0.015); wickets taken +0.01 (-0.07 to +0.09).
7. A4 (death yorkers) passes by 0.001 match points (-0.001, interval -0.011 to +0.009).
8. A7: the leg-stump line is still clearly worse than stumps (-0.029, -0.049 to -0.010); reported, not a failure by the test's wording.
9. Post-match notes are not measured on `calibrated-t20-04`, so its post-match panel keeps the synthetic evidence with the line saying it was measured on another model (ADR 048, "Projections"). Its likely total and win chance are measured (section 5), with their own misses listed there.

A4, A5, A6, A7, A8 (100% of 6,878 catches within one sector), A9 (largest term 7,000 bp) and A10 (registered draws only) pass, as round 4 recorded.

## 4. The holdout read (once, for `calibrated-t20-04`): FAIL

**Result: FAIL.** On the full-member holdout matches, `calibrated-t20-04` has **3 of 32** first-innings metrics within ±5% (`calibrated-t20-03`: 5 of 32) and **7 of 8** adjusted ratios inside their ranges (`-03`: 5 of 8). The rule was that all 32 and all 8 must hold. The model is not changed after this read.

**How it was read.** Once, after the model and the reproduction check were committed (commit `c1473aaa1fad8cd64d43dad9711642be730aa405`, model hash `94f175612ff1e837ad2a92a8cce1acc3c24b6868b10e770efee6e85848202a1b`), with:

```bash
python3 -I scripts/stage-c/t2004/t2004-holdout-read.py --archive /home/user/lcx-data/t20s_json.zip \
  --manifest /home/user/lcx-data/acquisition.json --splits docs/pavilion/stage-c/c1-splits.json \
  --frozen-model-hash 94f175612ff1e837ad2a92a8cce1acc3c24b6868b10e770efee6e85848202a1b \
  --frozen-commit c1473aaa1fad8cd64d43dad9711642be730aa405 \
  --game /home/user/lcx-data/t2004rel/release-balls.json --reference /home/user/lcx-data/t2004r4/raw/ref03-balls.json \
  --balls /home/user/lcx-data/t2004rel/real-holdout-balls.json \
  --out docs/pavilion/stage-c/c6-t2004-release/holdout-analysis.json
```

Exit 0. The script refuses to run a second time (its outputs exist), checks the archive and licence hashes against the acquisition manifest and `c1-splits.json`, and read exactly the 724 listed holdout matches (2025-08-30 to 2026-10-14) with C1's own fold; the metrics use the 131 full-member matches (28,983 deliveries), as round 4's realism tests and C2's holdout read did. The holdout ball table stays outside the repository; the analysis (derived aggregates only) is [`c6-t2004-release/holdout-analysis.json`](c6-t2004-release/holdout-analysis.json).

**Method, unchanged from round 4.** The 32 metrics (10 figures in each of the three phases, plus first-innings runs and wickets) are `scripts/stage-c/c6-objective.py` `phase_figures` on the first innings, for the real holdout and for the game alike, with the ±5% band of `t2004-realism.py`. The 8 adjusted ratios are `c1-analyse.py` `crossed_effects` on the game's balls, against the full-member holdout ranges C2 recorded (`docs/pavilion/stage-c/c2-holdout.json`, `criterion1Adjusted`). The game side is the 1,000 released baseline matches of section 2 (`calibrated-t20-04`) and round 4's 1,000 `calibrated-t20-03` reference matches on the same seeds (`ref03-balls.json`), each with captain V6 on both sides.

### Every metric, with `calibrated-t20-03` alongside

| Metric (first innings) | Real holdout | `-04` | `-04` gap | `-04` within ±5% | `-03` | `-03` gap | `-03` within ±5% |
| --- | ---: | ---: | ---: | --- | ---: | ---: | --- |
| Powerplay runs an over | 8.79 | 7.70 | -12.4% | **no** | 7.75 | -11.8% | no |
| Powerplay wickets per 100 balls | 4.69 | 5.28 | +12.7% | **no** | 5.27 | +12.4% | no |
| Powerplay dot % | 39.26 | 41.01 | +4.5% | yes | 38.35 | -2.3% | yes |
| Powerplay four % | 16.70 | 15.38 | -7.9% | **no** | 14.39 | -13.8% | no |
| Powerplay six % | 5.61 | 4.03 | -28.2% | **no** | 4.09 | -27.0% | no |
| Powerplay caught per 100 | 3.45 | 3.15 | -8.7% | **no** | 3.17 | -8.0% | no |
| Powerplay bowled per 100 | 0.75 | 1.14 | +52.0% | **no** | 1.15 | +53.5% | no |
| Powerplay lbw per 100 | 0.28 | 0.41 | +47.8% | **no** | 0.39 | +40.8% | no |
| Powerplay run out per 100 | 0.19 | 0.33 | +70.2% | **no** | 0.30 | +57.2% | no |
| Powerplay stumped per 100 | 0.02 | 0.24 | +1042.0% | **no** | 0.24 | +1016.1% | no |
| Middle runs an over | 8.40 | 7.38 | -12.2% | **no** | 7.79 | -7.3% | no |
| Middle wickets per 100 balls | 5.02 | 4.64 | -7.4% | **no** | 4.56 | -9.0% | no |
| Middle dot % | 26.13 | 30.54 | +16.9% | **no** | 28.36 | +8.5% | no |
| Middle four % | 9.23 | 9.87 | +7.0% | **no** | 10.98 | +19.0% | no |
| Middle six % | 6.03 | 3.60 | -40.2% | **no** | 3.81 | -36.8% | no |
| Middle caught per 100 | 3.44 | 2.87 | -16.4% | **no** | 2.80 | -18.6% | no |
| Middle bowled per 100 | 0.89 | 0.82 | -8.4% | **no** | 0.83 | -6.6% | no |
| Middle lbw per 100 | 0.36 | 0.53 | +48.5% | **no** | 0.50 | +40.2% | no |
| Middle run out per 100 | 0.12 | 0.37 | +214.8% | **no** | 0.37 | +213.1% | no |
| Middle stumped per 100 | 0.19 | 0.04 | -78.9% | **no** | 0.05 | -74.1% | no |
| Death runs an over | 10.07 | 8.80 | -12.6% | **no** | 9.21 | -8.6% | no |
| Death wickets per 100 balls | 9.09 | 9.53 | +4.9% | yes | 9.30 | +2.4% | yes |
| Death dot % | 21.39 | 23.22 | +8.6% | **no** | 21.86 | +2.2% | yes |
| Death four % | 11.79 | 7.73 | -34.4% | **no** | 8.59 | -27.2% | no |
| Death six % | 8.46 | 8.07 | -4.6% | yes | 8.48 | +0.2% | yes |
| Death caught per 100 | 5.75 | 8.05 | +39.9% | **no** | 7.82 | +35.8% | no |
| Death bowled per 100 | 1.40 | 0.41 | -70.4% | **no** | 0.44 | -68.8% | no |
| Death lbw per 100 | 0.48 | 0.05 | -89.1% | **no** | 0.07 | -84.8% | no |
| Death run out per 100 | 1.34 | 0.94 | -29.6% | **no** | 0.91 | -32.4% | no |
| Death stumped per 100 | 0.09 | 0.08 | -9.2% | **no** | 0.07 | -17.9% | no |
| First-innings runs | 169.04 | 154.04 | -8.9% | **no** | 160.24 | -5.2% | no |
| First-innings wickets | 6.68 | 7.11 | +6.4% | **no** | 7.01 | +4.9% | yes |

Within ±5% under `-04` (3): Powerplay dot %, Death wickets per 100 balls, Death six %. Under `-03` (5): Powerplay dot %, Death wickets per 100 balls, Death dot %, Death six %, First-innings wickets. Against `-03`, `-04` keeps powerplay dot %, death wickets and death six % in the band and loses death dot % and first-innings wickets.

**Outside ±5% under `calibrated-t20-04` (29 of 32):** Powerplay runs an over, Powerplay wickets per 100 balls, Powerplay four %, Powerplay six %, Powerplay caught per 100, Powerplay bowled per 100, Powerplay lbw per 100, Powerplay run out per 100, Powerplay stumped per 100, Middle runs an over, Middle wickets per 100 balls, Middle dot %, Middle four %, Middle six %, Middle caught per 100, Middle bowled per 100, Middle lbw per 100, Middle run out per 100, Middle stumped per 100, Death runs an over, Death dot %, Death four %, Death caught per 100, Death bowled per 100, Death lbw per 100, Death run out per 100, Death stumped per 100, First-innings runs, First-innings wickets.

### Adjusted ratios

| Ratio | Holdout range | `-04` | `-04` inside | `-03` | `-03` inside |
| --- | --- | ---: | --- | ---: | --- |
| Runs, batter | 1.392 to 1.587 | 1.387 | **no** | 1.360 | no |
| Runs, bowler | 0.749 to 0.881 | 0.753 | yes | 0.776 | yes |
| Boundary, batter | 1.674 to 2.079 | 1.741 | yes | 1.669 | no |
| Boundary, bowler | 0.612 to 0.779 | 0.615 | yes | 0.654 | yes |
| Non-dot, batter | 1.214 to 1.318 | 1.252 | yes | 1.240 | yes |
| Non-dot, bowler | 0.799 to 0.876 | 0.828 | yes | 0.846 | yes |
| Dismissal, batter | 0.785 to 1.000 | 0.805 | yes | 0.751 | no |
| Dismissal, bowler | 1.000 to 1.941 | 1.171 | yes | 1.140 | yes |

`-04` misses only the batter runs ratio, by 0.005 below its range (1.387 against 1.392); `-03` misses batter runs, batter boundary and batter dismissal.

### Reading

Both models are a long way from the holdout on the same things: too few runs (first innings 154 for `-04` and 160 for `-03`, against 169), too few sixes, and dismissal kinds out of proportion (too many run outs in the powerplay and middle overs, too many stumpings in the powerplay and too few in the middle, too few bowled and lbw at the death, too many catches at the death). `-04` scores fewer first-innings runs than `-03` on these matches (-6.2), mostly from the middle overs (7.38 an over against 7.79) and death fours. The holdout covers a later period than the calibration data (2025-08-30 onward); this read does not separate a change in real cricket over that period from the model's own misses. As decided on 1 December 2026, the result is published and does not block or change the model; the release decision stays with the owner.

## 5. Likely total and win chance, measured on `calibrated-t20-04`

Owner decision of 4 December 2026 on pull request #252 (option B): measure `calibrated-t20-04`'s likely-total and win-chance tables before release, the same way C8 and C8B measured `calibrated-t20-03`'s ([C8_CALIBRATED_PROJECTIONS.md](C8_CALIBRATED_PROJECTIONS.md), sections 3, 4 and 10). Post-match notes and scenario difficulty were not in that decision and are not measured here (the scenarios stay on `-03`). The holdout was not read again.

### 5a. Method (C8 and C8B's, unchanged; one deviation stated)

| Projection | Harness | Sample | Driver | Seeds |
| --- | --- | --- | --- | --- |
| Table `LC_T20_EXPECTATION_TABLE_C04_V1` | `scripts/pavilion-t20-expectation.ts --model=calibrated-t20-04` | 100 first innings | fixture autopilot, both sides the suggested eleven | the frozen 100-case corpus (`tests/fixtures/t20/seed_corpus.json`, SHA-256 `14fd1f01...`) |
| Table `LC_T20_EXPECTATION_TABLE_C04_CAPTAIN_V1` | `... --model=calibrated-t20-04 --driver=captain` | 100 first innings | live computer captain (V6, batting policy V3) on both sides, asked before every ball | as above |
| Win chance evaluation (B9) | `scripts/pavilion-win-chance-evaluate.ts <out> --model=calibrated-t20-04 [--table=captain or c03] [--driver=captain]` | the 100 chases of the same matches, every over | autopilot, and the live computer captain | as above |
| Fixed states | `scripts/stage-c/c8-projection-compare.ts <out> --c04` | the C8 states | none (reads the tables) | none |

**Deviation.** Each corpus case is set up as the `LC_T20_SETUP_V3` request a new exhibition with the world's clubs sends (as the release harness's `releaseSetupFor` builds it), not through `validateT20ResearchMatchSetup`, which does not accept `-04`. `--table=c03` is new: it scores `-04`'s chases against `-03`'s table, for comparison only. Without `--model=calibrated-t20-04` (or `--c04`) every script and its output are unchanged: the synthetic and `-03` tables pass `--check`, and the synthetic and `-03` evaluations and both C8 comparisons are rewritten byte for byte (section 5e).

**Formats.** The tables are new generated data under new identifiers; no table, projection or table version is stored in any save, archive, export or record (C8, section 7), so no persisted format changes and none needs a new version.

### 5b. The tables

Mean first innings (the over 0 cell; 95% interval, normal approximation), from `docs/pavilion/stage-c/c6-t2004-release/projection-compare.json`:

| Table | Driver | Mean (95% interval) | sd |
| --- | --- | --- | ---: |
| `C03_V1` | autopilot | 147.0 (141.0 to 153.0) | 30.5 |
| `C03_CAPTAIN_V1` | computer captain | 159.8 (152.7 to 166.9) | 36.4 |
| **`C04_V1`** | autopilot | **137.7 (131.8 to 143.6)** | 30.3 |
| **`C04_CAPTAIN_V1`** | computer captain | **152.1 (144.7 to 159.5)** | 37.7 |

So `-04` scores 9.3 runs fewer than `-03` under the autopilot and 7.7 fewer under the computer captain, the same direction as the holdout read (section 4: 154.0 against 160.2 in the release measurement).

### 5c. Likely total

**Which table.** By C8B's rule (the computer side bats under captain V6), a `-04` match's likely total reads `C04_CAPTAIN_V1` (`t20LikelyTotalTableFor`). Likely total at the C8 states (interval for the unrounded total, as in C8 section 4b; n is the innings in the cell):

| State | `-03` captain table (what `-03` shows) | `-04` captain table (what `-04` now shows) | `-04` autopilot table |
| --- | --- | --- | --- |
| 0 for 0, start | 160 (152.7 to 166.9; n 100) | 150 (144.7 to 159.5; n 100) | 140 (131.8 to 143.6; n 100) |
| 12 for 0 after 2 overs | 155 (149.9 to 164.1; n 87) | 155 (145.6 to 159.8; n 83) | 135 (131.5 to 143.1; n 93) |
| 45 for 1 after 6 overs | 165 (159.3 to 172.5; n 39) | 160 (153.6 to 168.0; n 37) | 140 (132.1 to 143.3; n 63) |
| 80 for 3 after 10 overs | 170 (162.9 to 174.7; n 51) | 165 (157.1 to 168.5; n 49) | 145 (141.4 to 150.4; n 49) |
| 115 for 4 after 15 overs | 160 (156.7 to 163.5; n 49) | 155 (153.8 to 160.8; n 50) | 150 (144.7 to 152.5; n 27) |
| 140 for 6 after 18 overs | 155 (154.0 to 158.2; n 51) | 155 (152.8 to 156.2; n 54) | 145 (145.4 to 149.4; n 20) |

### 5d. Win chance (the B9 evaluation)

Files in `docs/pavilion/b9/`, `win-chance-evaluation-calibrated-t20-04*.json`. 100 chases each; points are the start of every over of every chase.

| Chases | Table | Points | Won | Brier, raw | Folds: raw against recalibrated |
| --- | --- | ---: | ---: | ---: | --- |
| Autopilot (B9 method) | **`C04_V1`** | 1,810 | 47 | **0.110** | 0.131 against 0.187; 0.089 against 0.116 |
| Autopilot | `C04_CAPTAIN_V1` | 1,810 | 47 | 0.159 | 0.153 against 0.185; 0.165 against 0.112 |
| Autopilot | `C03_V1` (borrowed, comparison only) | 1,810 | 47 | 0.122 | 0.130 against 0.189; 0.115 against 0.116 |
| Computer captain | **`C04_V1`** | 1,823 | 39 | **0.140** | 0.174 against 0.195; 0.105 against 0.147 |
| Computer captain | `C04_CAPTAIN_V1` | 1,823 | 39 | 0.169 | 0.167 against 0.196; 0.172 against 0.139 |
| Computer captain | `C03_V1` (borrowed) | 1,823 | 39 | 0.142 | 0.163 against 0.194; 0.121 against 0.143 |

Base-rate Brier scores: 0.246 (autopilot chases) and 0.236 (computer captain chases).

**Decision: the win chance reads `C04_V1`, raw** (`t20WinChanceTableFor`). It has the lowest Brier score on both sets of chases. B9's recalibration rule (ship only if better in both folds) is not met: recalibration is worse in both folds on both sets. This is the same choice C8B made for `-03`.

Raw calibration of `C04_V1` (mean predicted against observed; bands 0.1 to 0.3, 0.3 to 0.5, 0.5 to 0.7, 0.7 to 0.9, 0.9 and over):
- autopilot chases: 0.196 against 0.198; 0.400 against 0.357; 0.596 against 0.551; 0.799 against 0.750; 0.969 against 0.997;
- computer captain chases: 0.194 against 0.283; 0.392 against 0.461; 0.602 against 0.500; 0.809 against 0.833; 0.970 against 0.978.

Chase win chance shown at the C8 states (unrounded in brackets), `-03`'s table against `-04`'s: 107 from 120, none down, 90 (90.8) against 85 (84.8); 147 from 120, none down, 50 (50.7) against 40 (38.6); 170 from 120, none down, 25 (23.0) against 15 (14.7); 60 from 60, 1 down, 90 (90.8) against 80 (80.4); 90 from 60, 2 down, 15 (15.0) against 5 (7.1); 80 from 60, 3 down, 30 (31.2) against 20 (19.9); 50 from 36, 4 down, 10 (11.2) against 5 (7.0); 30 from 24, 5 down, 50 (50.9) against 45 (46.8); 12 from 12, 7 down, 35 (33.0) against 20 (18.6).

### 5e. Misses in the projections

1. **On the computer captain's chases the win chance is less accurate than on the autopilot's** (Brier 0.140 against 0.110). It understates the chaser in the 0.1 to 0.5 bands (0.194 predicted against 0.283 observed; 0.392 against 0.461) and overstates it from 0.5 to 0.7 (0.602 against 0.500). A quick match's computer side plays under the captain, so this is closer to what a player sees. `-03` has the same gap (0.105 against 0.162).
2. **`-04`'s own table beats the borrowed `-03` table by little on the computer captain's chases** (0.140 against 0.142); on the autopilot's chases the margin is larger (0.110 against 0.122). It ships because each model reads its own table (C8, section 2) and it is best on both sets.
3. **The captain table is a poor win-chance predictor** (0.159 and 0.169), as for `-03`; it is used for the likely total only. Its recalibration is better in one fold and worse in the other on each set, which by B9's rule is no evidence.
4. **The likely total's accuracy is not measured**, by this method or by C8's. The C8 method compares the tables at fixed states; nothing scores the likely total against the totals innings went on to make. The same is true of `-03`.
5. **Thin cells.** 100 innings a table; at the C8 states, cells hold 20 to 100 innings (for example `C04_V1` at 140 for 6 after 18 overs, n 20; `C04_CAPTAIN_V1` at 45 for 1 after 6 overs, n 37). A single state's value is uncertain; cells under 5 innings fall back to the whole over, as for every table.
6. **Post-match notes are not measured on `-04`**, which was not part of this decision; a `-04` match's panel keeps the synthetic evidence with the "another model" line (section 3, item 9).
7. In-model evidence only: these tables describe `calibrated-t20-04` in this game, not real cricket, and the model itself fails its holdout read (section 4).

### 5f. Commands (Linux container, 4 cores, Node 22; at `2e3aeef` plus this change's working tree)

| Command | Result |
| --- | --- |
| `node --import tsx scripts/pavilion-t20-expectation.ts --model=calibrated-t20-04` | PASS (exit 0; 100 innings) |
| `node --import tsx scripts/pavilion-t20-expectation.ts --model=calibrated-t20-04 --driver=captain` | PASS (exit 0; 100 innings) |
| `... pavilion-t20-expectation.ts --check`, `--model=calibrated-t20-03 --check` and `--model=calibrated-t20-03 --driver=captain --check`, with the changed script | PASS (exit 0 each) |
| `... pavilion-t20-expectation.ts --model=calibrated-t20-04 --check` and `--model=calibrated-t20-04 --driver=captain --check` | PASS (exit 0 each) |
| `node --import tsx scripts/pavilion-win-chance-evaluate.ts <out> --model=calibrated-t20-04`, with `--table=captain`, `--table=c03`, and each again with `--driver=captain` (six runs) | PASS (exit 0 each) |
| `... pavilion-win-chance-evaluate.ts <tmp>` and `<tmp> --model=calibrated-t20-03`, each `cmp` with the committed `win-chance-evaluation.json` and `win-chance-evaluation-calibrated-t20-03.json` | PASS (exit 0; identical) |
| `node --import tsx scripts/stage-c/c8-projection-compare.ts <tmp>` and `<tmp> --captain`, each `cmp` with C8's committed files | PASS (exit 0; identical) |
| `node --import tsx scripts/stage-c/c8-projection-compare.ts docs/pavilion/stage-c/c6-t2004-release/projection-compare.json --c04` | PASS (exit 0) |
