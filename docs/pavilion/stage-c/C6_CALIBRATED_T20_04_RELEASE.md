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

## 4. The holdout read (once, for `calibrated-t20-04`)

Pending: the read runs once, after the model and the reproduction check are committed, and its result is published here whether it passes or fails.
