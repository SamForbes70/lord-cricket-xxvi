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
9. Projections: no likely-total or win-chance table and no post-match notes are measured on `calibrated-t20-04`, so its matches show none (ADR 048, "Projections").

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
