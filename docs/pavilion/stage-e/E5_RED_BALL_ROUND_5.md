# Stage E slice E5: the fifth registered red-ball round, a model refit (research only)

**Status: research only.** Nothing here changes the game. The game's captain (`LC_RED5_TACTICAL_CAPTAIN_V1`), `tacticalRed5Step`, the red-ball engine (`LC_RED5_01`), the generator, the probability packs, the model registry, every contract and schema, every persisted format, the world file and every default stay unchanged. The refitted candidate is research data under `docs/pavilion/stage-e/fit-e5/` and is never registered. The Test holdout (2024-01-01 onward, 118 matches) is not read.

**Authority.** After reading E4's results ([E4_RED_BALL_ROUND_4.md](E4_RED_BALL_ROUND_4.md), section 5, proposal 1b), the owner chose "a registered model refit round, then re-measure V4". This rests on the owner's decisions of 4 December 2026 ([OWNER_DECISIONS_2026-12-04.md](../../decisions/OWNER_DECISIONS_2026-12-04.md)): research first, a separate versioned game pull request for any game change, weather off by default, the world unchanged.

**Base.** Branch `stage-e/red-ball-round-5` from `main` at `fe1690e` (E4 merged as #262), 5 December 2026.

**Names.** The refitted candidate is the research name `calibrated-red-ball-03`, called f7 in the round summary; its fitting candidates are g0 to g6 (so that they are not confused with E2's f0 to f8). f6 is E2's chosen candidate `calibrated-red-ball-02` ([`fit-e2/f6-pack.json`](fit-e2/f6-pack.json), unchanged). V4 is E4's research captain `LC_E4_RESEARCH_RED5_CAPTAIN_V4` at its chosen point p5 (follow-on lead 250, κ 3.5), **fixed: not retuned in this round**. V3 is E3's captain at g4; V1 is the game's current captain.

## Part A: registration (committed and pushed before any E5 candidate is run)

### A1. What stays fixed

E1's to E4's harness, corpus, metrics (`red-ball-metrics.ts`), splits ([`e1-splits.json`](e1-splits.json)), the real train and validation record files (E2's extraction, unchanged, kept outside the repository), the 60 headline metrics, the ±5% tolerance, the match bootstrap (200 replicates, seed 20261204), the Wilson intervals for rare events, E3's seven readiness measures and E3's J_cap (reported only). f6's 28 fitted values stay as they are in every innings. V4 is p5 everywhere. Weather is off in every arm. There is no weather arm.

The harness (`scripts/stage-e/e1-red-game.ts`) gains one additive feature: a phase-keyed map may carry a key `<sub-phase>_I<n>` (for example `RED_LATE_I4`), used in innings n (batting order, 1 to 4) in place of the sub-phase's own value. A pack without such keys reads exactly as before (unit test: f6 gives the same components in every innings, and g0 plays f6's match delivery for delivery).

### A2. Why the model, and what may change

E4 found that V4 meets 3 of 7 readiness measures (5 needed) and that the remaining misses come mainly from f6 (E4, Part B, on repeats 40 to 49, train):

| Metric | Real train | V4 on f6 | Gap |
| --- | ---: | ---: | ---: |
| `inn1.wicketsPer10Overs` | 0.887 | 0.948 | +6.8% |
| `inn2.wicketsPer10Overs` | 0.957 | 0.970 | +1.3% |
| `inn3.wicketsPer10Overs` | 1.042 | 1.030 | -1.1% |
| `inn4.wicketsPer10Overs` | 1.149 | 0.982 | **-14.5%** |
| `inn1.runRate` | 3.297 | 3.080 | -6.6% |
| `inn2.runRate` | 3.208 | 3.132 | -2.4% |
| `inn3.runRate` | 3.213 | 3.239 | +0.8% |
| `inn4.runRate` | 3.045 | 3.166 | +4.0% |
| `inn1.runs.mean` | 348 | 304 | **-12.8%** |

Real Tests get harder to bat in as the match goes on: wickets per 10 overs rise from 0.89 in the first innings to 1.15 in the fourth and the run rate falls from 3.30 to 3.05. f6 has the same rate in every innings (about 0.95 to 1.03), because its terms are keyed by the overs of an innings, not by the innings. That gives the two biases E4 named: the fourth innings is too easy (chase win 43.1% against 30.4%, chases drawn 29.2% against 15.9%) and the first innings is too short (follow-on available in 13.5% of matches against 20.9%, innings victories 14.4% against 18.5%, mean target 277 against 303).

**What may change (four values, nothing else):** an innings-1 and an innings-4 term of each of two kinds (`scripts/stage-e/e5-candidate.ts`), applied in every sub-phase of that innings on top of f6:

| Parameter | Term | Target (train) | Bounds |
| --- | --- | --- | --- |
| `innings.I1.wicket`, `innings.I4.wicket` | added to the bowled and the lbw intercepts after a miss or pad (log-odds, bp), and the catch chance of a covered aerial shot or edge raised by round(2,400 x (exp(w / 10,000) - 1)) bp, so every main way of getting out moves by about the same factor | `inn1.wicketsPer10Overs`, `inn4.wicketsPer10Overs` | ±10,000 |
| `innings.I1.scoring`, `innings.I4.scoring` | added to the "1", "2", "3" and "4" run categories of a ground shot (scoring against a dot) | `inn1.runRate`, `inn4.runRate` | ±10,000 |

2,400 bp is E2's base catch opportunity (`e2-fit.ts`). Innings 2 and 3 keep f6's values (both within ±2.5% on wickets and run rate). Run outs, stumpings, the legality and bye terms and the team spread are not touched.

### A3. Start

**g0:** f6 unchanged with every innings term 0. g0 plays f6's match (unit test).

### A4. Objective J5 (train only)

J5 = sum of ((game - real train) / scale)^2 over **E2's 29 terms unchanged** (`E2_OBJECTIVE_TERMS`, which already include first- and second-innings mean runs) **plus 8 innings terms**: wickets per 10 overs and run rate of each innings 1 to 4, each scale the half-width of the real train split's 95% bootstrap interval as published in [`e4-analysis.json`](e4-analysis.json), rounded to three places (`E5_INNINGS_TERMS` in `scripts/stage-e/e5-fit.ts`): wickets 0.034 / 0.037 / 0.045 / 0.049; run rate 0.055 / 0.048 / 0.065 / 0.086. 37 terms. A term with no game figure scores 1,000,000, as before. The innings 2 and 3 terms guard against the refit breaking the innings it does not target.

### A5. Fitting seeds and driver

Each candidate plays **400 matches** on the **fitting seeds, corpus repeats 50 to 53**, V4 at p5 on both sides, run mechanically by `scripts/stage-e/e5-fit-run.sh`, one run (two processes) at a time.

### A6. Step rule (`e5-fit.ts nextParams`), train figures only

E1's and E2's rule applied to the four values:
- **Base:** the evaluated candidate with the smallest J5 so far (ties: the later). **Step factor** f = 1, halved after each candidate whose J5 is not at or below the best before it, reset to 1 on an improvement.
- **Move** of each value toward its own target: value += f x 10,000 x (ln real - ln game of its target) / s, the default slope s 1.0 for the wicket terms and 0.5 for the scoring terms; s is the secant over the most recent pair of evaluated candidates that differ in that value, when positive and finite. Clamped to ±10,000, rounded to 100.

### A7. Stops

At most six candidates after g0 (g1 to g6). Early stop after a candidate on which all four targets (`inn1.wicketsPer10Overs`, `inn1.runRate`, `inn4.wicketsPer10Overs`, `inn4.runRate`) lie within ±2.5% of train, or when a step changes no value.

### A8. Choice (train only)

**Among every evaluated candidate, g0 included, the smallest J5** on the fitting seeds against real train (ties: the earlier candidate). `e5-fit.ts` reads the real **train** file only and refuses any path naming validation or the holdout. If g0 is chosen, the refit did not improve on f6; that is reported as such and the measurement still runs. J_cap and the headline band count on the fitting seeds are reported beside J5 but are not used. The choice is committed and pushed (`E5_CHOSEN_CANDIDATE` in `e5-fit.ts`) before any measurement arm runs and before any validation figure for E5 is computed.

### A9. Fresh seeds and measurement after the choice

Earlier rounds played game records on corpus repeats 0 to 9, 20 to 23, 30 to 33, 40 to 49, 90 and 95 (`E5_EARLIER_ROUND_REPEATS`). E5 uses none of them: **fitting on repeats 50 to 53, measurement on repeats 60 to 69, smoke on repeat 96**. A unit test checks the lists; `e5-analyse.ts` refuses a game file with any repeat outside 60 to 69. Every reference arm is re-run on the measurement seeds; nothing is reused from E4.

All on the measurement seeds (repeats 60 to 69), weather off, 1,000 matches each:

| Arm | Model | Captain |
| --- | --- | --- |
| `V4` | f7 (the chosen candidate) | V4 (p5) |
| `V4f6` (isolates the model change) | f6 | V4 (p5) |
| `V3` | f7 | V3 (g4) |
| `V1` (current captain; sets the band floor) | f7 | V1 (`tacticalRed5Step`, BALANCED) |

A11 k = 2 is optional in this round and is **not run**, to keep the machine within two heavy processes.

### A10. What is reported

For every arm, against real train and validation: every readiness measure, every E3 captain measure, rare events with Wilson intervals, target bands with win and draw rates, the full 60-metric band count with every miss on both splits, and J_cap. For f7 against f6 (both with V4): the eight innings terms, `inn1.runs.mean`, follow-on available, innings victories, chase win and draw rates, draws and the mean target.

### A11. The readiness test (E3's and E4's, not loosened)

V4 on f7 is proposed as ready for a separate, versioned game pull request when, on its 1,000-match arm against real train:
1. at least **5 of these 7** lie inside the real train 95% interval: draws, follow-on enforced when available (Wilson), first innings declared, first innings of 600 or more (Wilson), mean target, chase win rate, innings victories (each judged exactly as in E3 and E4); and
2. its headline band count against train is at least **max(31, the current captain V1's count on the same seeds and model, less 2)**.

`readinessVerdict` in `e4-captain.ts` (unchanged) computes it through `verdicts` in `e4-analyse.ts`. The test is a proposal to the owner, not an owner gate. A ready verdict would also need the model itself (f7) to be released, which is a separate owner decision (f6's release is still open).

### A12. Stop conditions and deviations

Any harness error stops the round until it is explained. No step reads the holdout, and validation is not read until the choice is committed and pushed. Arms run in resumable chunks of 200 matches merged in repeat order, at most two heavy processes of this round at once. Any departure from this registration is reported as a deviation, with its reason, next to the results.

**Disclosure.** The choice of what may change (innings-1 and innings-4 terms) and the targets came from E4's published findings on f6 (game records on repeats 40 to 49 against real train). The E4 document, which this round's author read, also prints E4's validation figures; no real validation or holdout record file was read for this registration, and the step rule and choice read train only. Before this registration was pushed, the unit tests in `tests/unit/stage-e-red-ball-round5.test.ts` were run: they play two matches on a test seed outside the corpus (g0 against f6, and one test parameter set that is not a fitting candidate), and no metric of them was read. A smoke run of g0 on 3 matches of corpus repeat 96 (no metric read) runs after this registration is pushed.

## Part B: results

### Fit and choice (A3 to A8)

`scripts/stage-e/e5-fit-run.sh`, run mechanically: 400 matches a candidate on the fresh fitting seeds (corpus repeats 50 to 53), V4 at p5 on both sides. Parameter files, packs, step and objective outputs: [`fit-e5/`](fit-e5/); the choice: [`fit-e5/choice.json`](fit-e5/choice.json). Real train only; no validation figure was computed for any candidate.

| Candidate | Moved from (step factor) | Innings 1 wicket / scoring | Innings 4 wicket / scoring | J5 (train) | J_cap (train, reported only) | Headline within ±5% of train (reported only) |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| g0 (= f6) | start | 0 / 0 | 0 / 0 | 104.7 | 49.3 | 29 |
| **g1** | g0 x 1 | -1,200 / +1,700 | +1,400 / -1,000 | **26.4** | 47.6 | 35 |

Gaps to real train on the fitting seeds (wickets per 10 overs, run rate):

| Innings | g0 wickets | g1 wickets | g0 run rate | g1 run rate |
| --- | ---: | ---: | ---: | ---: |
| 1 | +12.8% | -2.4% | -8.3% | +1.4% |
| 2 | +0.2% | +0.1% | -1.5% | -1.5% |
| 3 | -4.3% | -4.7% | -1.2% | +1.2% |
| 4 | -12.8% | -2.0% | +5.2% | +1.1% |

First-innings mean runs: g0 284, g1 342 (real train 348).

- **Early stop (A7) after g1:** all four targets lie within ±2.5% of train, so the fit stopped after one step. No other candidate was run.
- **Chosen: g1** (A8: the smaller J5, 26.4 against 104.7). `calibrated-red-ball-03` (f7) is g1 (components SHA-256 `7bff87804e0a4e30f981f3abc49ee5ed08f173a45b7e016bb1ae2f930bc5fc3f`), `E5_CHOSEN_CANDIDATE` in `e5-fit.ts`. Committed and pushed before any measurement arm ran and before any validation figure for E5 was computed.
- On the fitting seeds the captain objective J_cap hardly moves (49.3 to 47.6): the innings terms fix the innings they target, but whether that moves the captain measures is for the measurement to show.
