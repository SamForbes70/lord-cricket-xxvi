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

### Deviations from Part A

- **None in the fit, the choice or the arms' content.** The fit ran as registered and stopped early after g1 by A7. The choice (`5c7fe86`) was pushed before any measurement arm ran; validation was first read after that push.
- **One operational restart.** The background job running the arms reached the session's two-hour limit during the V1 arm (after its parts for repeats 60 to 65 were saved) and was stopped. It was restarted once and resumed from the saved parts; the unfinished part for repeats 66 and 67 was removed and replayed. The harness is deterministic, so the replay gives the same records.
- **A11 k = 2 not run** (optional, as registered in A9).

### Measurement (A9 and A10)

All arms on the fresh measurement seeds (repeats 60 to 69), 1,000 matches each, weather off. Summary: [`e5-analysis.json`](e5-analysis.json), produced by `scripts/stage-e/e5-analyse.ts` (real values and 95% intervals, every arm's measures, gaps, misses, rare events, readiness rows and verdicts). In the analysis file the arms are `V4` (f7), `V4f6`, `V3` (f7) and `V1` (f7).

**The model change (V4 on f7 against V4 on f6, same seeds and captain):**

| Metric | Real train (95%) | V4 on f6 | V4 on f7 |
| --- | --- | ---: | ---: |
| Wickets per 10 overs, innings 1 / 2 / 3 / 4 | 0.887 / 0.957 / 1.042 / 1.149 | 0.965 / 0.979 / 0.979 / 1.024 | 0.837 / 0.977 / 0.989 / **1.159** |
| Run rate, innings 1 / 2 / 3 / 4 | 3.30 / 3.21 / 3.21 / 3.05 | 3.07 / 3.09 / 3.23 / 3.22 | 3.39 / 3.10 / 3.25 / 3.01 |
| First innings, mean runs | 348 (338 to 362) | 298 (-14.3%) | **356** (+2.3%) |
| First innings, 10th / 50th / 90th percentile | 183 / 331 / 548 | 140 / 284 / 454 | 174 / 367 / 520 |
| Follow-on available, per match | 20.9% (17.2 to 24.8) | 15.1% | **23.7%** |

Both biases E4 named are closed: fourth-innings wickets move from -10.8% to +0.9% of train and first-innings runs from -14.3% to +2.3%; follow-ons are now available about as often as in real Tests. On the measurement seeds the first-innings wickets overshoot a little (-5.7%, against -2.4% on the fitting seeds).

**The seven readiness measures and the band counts (same seeds):**

| Measure | Real train (95%) | Real validation | **V4 on f7** | V4 on f6 | V3 on f7 | V1 on f7 |
| --- | --- | --- | --- | --- | --- | --- |
| Draws, per match | 19.6% (16.7 to 22.8) | 17.1% | 28.3% | 25.3% | 24.2% | 24.5% |
| Follow-on enforced when available | 47.9% (Wilson 38.2 to 57.8) | 44.4% | 69.6% | 62.3% | **38.4%** | 100% |
| First innings declared | 20.3% (16.8 to 23.9) | 17.9% | 33.5% | **18.3%** | 33.5% | **21.3%** |
| First innings of 600 or more | 2.6% (Wilson 1.5 to 4.6) | 0.9% | 6.6% | **2.3%** | 6.6% | 0 |
| Fourth-innings target, mean | 303 (287 to 321) | 278 | 283 | 276 | **293** | 234 |
| Chase win rate | 30.4% (24.7 to 35.8) | 42.0% | **31.3%** | 43.7% | **31.2%** | 41.6% |
| Innings victories, per match | 18.5% (15.0 to 22.0) | 19.7% | **16.7%** | **15.3%** | 13.1% | 22.0% |
| **Inside the real train interval** | | | **2 of 7** | 3 of 7 | 3 of 7 | 1 of 7 |
| Chase draw rate | 15.9% (12.5 to 19.1) | 15.9% | 28.9% | 25.0% | 23.2% | 24.1% |
| Third innings declared | 35.6% (31.5 to 40.5) | 29.5% | 39.7% | 34.0% | 49.4% | 38.4% |
| Successful chases of 350 or more, per match | 0.7% (Wilson 0.2 to 1.9) | 1.7% | 2.7% | 4.5% | 4.0% | 0 |
| J_cap, train / validation | | | 54.7 / 89.8 | 26.5 / 29.6 | 46.8 / 82.6 | 224.3 / 163.1 |
| Headline metrics within ±5%, train / validation | | | **35** / 22 | 29 / 24 | 39 / 21 | 36 / 21 |

Bold marks a value inside the real train interval. V1's innings victories (22.0%) lie just above the interval's 21.96%.

**What f7 changes for V4.** The fourth innings is now as hard as real, so the chase win rate falls inside the real interval (31.3% against 43.7% on f6), and the longer first innings make more follow-ons available (23.7% against 15.1%), so innings victories stay inside (16.7%). But V4's first-innings rule (declare at 450 or more with 6 down or after 150 overs, cap 600) was set by E3 and E4 on f6, whose first innings were 13% short. With real-length first innings it fires much more often: first innings are declared in 33.5% of matches against 20.3% real, and 6.6% reach 600 against 2.6%. The follow-on rule (lead 250) now meets more large leads and enforces 69.6% of those available against 47.9%. Draws do not improve (28.3% against 25.3% on f6 and 19.6% real): chases are still drawn 28.9% of the time against 15.9%. [Inference] With innings-4 wickets now at real pace, the remaining draw excess comes from how much time the targets leave (third-innings declarations 39.7% against 35.6%, κ 3.5) and from late-innings wickets (`overs81on.wicketsPer10Overs` -10.8%), not from the fourth-innings rate.

**V3 on f7** meets 3 of 7 (follow-on, mean target, chase win) and has the best band count of any red-ball arm so far against train (39 of 60), but its first-innings declarations (33.5%) and 600-plus first innings (6.6%) overshoot in the same way, it enforces too few follow-ons for innings victories (13.1%), and its draws are 24.2%.

**Validation.** The real validation split's first innings are shorter (mean 324) than train's (348), so moving the first innings to train moves it away from validation: V4's headline count against validation falls from 24 (f6) to 22 (f7). The refit was fitted and chosen on train only, as registered.

### Every miss of V4 on f7

**The readiness measures outside the real train interval (5 of 7):** draws 28.3%; follow-on enforced when available 69.6% (Wilson 63.5 to 75.1, above 57.8); first innings declared 33.5%; first innings of 600 or more 6.6% (Wilson 5.2 to 8.3, above 4.6); mean target 283 (just below 287).

**Every headline metric outside ±5% of train (25):** inn1.runs.p50 +10.9%; inn1.runs.p90 -5.1%; inn1.wicketsPer10Overs -5.7%; inn3.wicketsPer10Overs -5.0%; overs81on.wicketsPer10Overs -10.8%; all.fourPct +5.1%; dismissal.runOut.share +23.6%; dismissal.stumped.share -96.4%; inn1.allOut.rate -16.6%; inn1.declared.rate +65.3%; inn2.allOut.rate +12.8%; inn3.declared.rate +11.6%; result.draw.rate +44.6%; result.batFirstWin.rate -9.2%; result.batSecondWin.rate -13.9%; result.inningsWin.rate -9.6%; followOn.available.rate +13.6%; chase.rate +5.0%; chase.target.mean -6.9%; chase.draw.rate +81.7%; chase.under150.win -7.4%; chase.150to249.win -26.0%; chase.250to349.win +49.7%; teams.runsPerWicketScored.trueSd -54.2%; teams.runsPerWicketConceded.trueSd +54.6%.

**Every headline metric outside ±5% of validation (38):** inn1.runs.mean +9.9%; inn3.runs.mean +15.7%; inn1.runs.p10 +15.5%; inn1.runs.p50 +12.9%; inn1.overs.mean +7.8%; inn3.overs.mean +17.7%; inn1.wicketsPer10Overs -13.5%; inn3.wicketsPer10Overs -19.0%; inn4.wicketsPer10Overs +6.3%; overs21to80.wicketsPer10Overs -8.6%; overs81on.wicketsPer10Overs -15.3%; all.runsPerWicket +8.5%; all.sixPct -13.7%; all.extras.per100Overs -7.9%; all.wides.per100Overs +7.6%; all.noBalls.per100Overs -24.8%; all.byes.per100Overs -12.9%; dismissal.runOut.share +25.0%; dismissal.stumped.share -96.9%; inn1.allOut.rate -18.9%; inn1.declared.rate +86.6%; inn2.allOut.rate +8.4%; inn3.declared.rate +34.9%; result.draw.rate +65.5%; result.batFirstWin.rate +22.6%; result.batSecondWin.rate -41.5%; result.inningsWin.rate -15.1%; match.overs.mean +8.9%; lead.inn1.absMean +16.0%; followOn.available.rate +54.0%; chase.win.rate -25.6%; chase.draw.rate +81.9%; chase.under150.win -8.5%; chase.150to249.win -44.5%; chase.250to349.win -39.2%; teams.points.trueSd +70.5%; teams.runsPerWicketScored.trueSd -53.0%; teams.runsPerWicketConceded.trueSd +198.1%.

**References, every headline miss against train:** V4 on f6 (31): inn1.runs.mean -14.3%; inn3.runs.mean +6.1%; inn1.runs.sd -7.3%; inn1.runs.p10 -23.5%; inn1.runs.p50 -14.2%; inn1.runs.p90 -17.1%; inn1.overs.mean -7.8%; inn3.overs.mean +7.3%; inn1.runRate -7.0%; inn4.runRate +5.7%; inn1.wicketsPer10Overs +8.8%; inn3.wicketsPer10Overs -6.0%; inn4.wicketsPer10Overs -10.8%; dismissal.runOut.share +21.3%; dismissal.stumped.share -96.1%; inn1.declared.rate -9.7%; inn2.allOut.rate +12.8%; result.draw.rate +29.3%; result.batFirstWin.rate -31.5%; result.batSecondWin.rate +29.9%; result.inningsWin.rate -17.2%; followOn.available.rate -27.6%; chase.rate +7.5%; chase.target.mean -9.1%; chase.win.rate +43.8%; chase.draw.rate +56.9%; chase.under150.win -5.2%; chase.150to249.win +17.0%; chase.250to349.win +166.7%; teams.runsPerWicketScored.trueSd -62.5%; teams.runsPerWicketConceded.trueSd +36.1%. V3 on f7 (21): inn1.runs.p50 +10.9%; inn1.runs.p90 -5.1%; inn1.wicketsPer10Overs -5.7%; overs81on.wicketsPer10Overs -10.4%; dismissal.runOut.share +23.0%; dismissal.stumped.share -97.5%; inn1.allOut.rate -16.6%; inn1.declared.rate +65.3%; inn2.allOut.rate +12.8%; inn3.declared.rate +38.8%; result.draw.rate +23.7%; result.batFirstWin.rate -7.8%; result.inningsWin.rate -29.1%; followOn.available.rate +13.6%; chase.rate +10.7%; chase.draw.rate +45.4%; chase.under150.win -7.5%; chase.150to249.win -22.7%; chase.250to349.win +43.8%; teams.runsPerWicketScored.trueSd -61.9%; teams.runsPerWicketConceded.trueSd +55.1%. V1 on f7 (24): inn1.runs.mean +5.7%; inn1.runs.p50 +10.9%; inn3.wicketsPer10Overs -6.3%; overs81on.wicketsPer10Overs -10.4%; all.byes.per100Overs -5.0%; dismissal.runOut.share +25.0%; dismissal.stumped.share -96.9%; inn1.declared.rate +5.1%; inn2.allOut.rate +12.8%; inn3.declared.rate +7.8%; result.draw.rate +25.2%; result.batFirstWin.rate -7.4%; result.inningsWin.rate +19.1%; lead.inn1.absMean +10.3%; followOn.available.rate +29.9%; chase.target.mean -23.0%; chase.win.rate +37.0%; chase.draw.rate +51.4%; chase.under150.win -10.6%; chase.150to249.win -17.1%; chase.250to349.win +94.2%; teams.points.trueSd +5.2%; teams.runsPerWicketScored.trueSd -53.0%; teams.runsPerWicketConceded.trueSd +50.1%. Their validation misses (V4 on f6 36, V3 39, V1 39) are listed in `e5-analysis.json`.

Run outs (+24%), stumpings (-96%), the team spread and late-innings wickets are misses of every arm on both models; the refit did not target them.

### A11: is V4 on f7 ready for the game pull request?

**No, by the registered test.** Condition 2 holds: 35 of 60 within ±5% of train, against a floor of 34 (V1 on f7 has 36, less 2). Condition 1 fails: only **2 of 7** readiness measures lie inside the real train interval (chase win rate, innings victories), against the 5 required, one fewer than V4 on f6 on the same seeds (3 of 7). No arm reaches 5 of 7.

## 5. Proposed owner decisions

1. **The refit (f7, `calibrated-red-ball-03`) does what it was registered to do for the model** and is the better model on train: the two biases E4 named are closed (fourth-innings wickets +0.9%, first-innings runs +2.3%, follow-on availability inside the real interval), and the band count against train rises from 29 to 35 of 60 with V4 (39 with V3). It does not help V4 pass: V4's first-innings and follow-on constants were tuned on f6's short first innings and now overshoot, so V4 meets 2 of 7. Recommendation:
   - **(a) A registered V5 captain tuning round on f7** (proposed): the captain's first-innings declaration threshold (now 450 with 6 down or 150 overs), the follow-on lead and κ, tuned on fresh seeds with f7, as E4 did on f6. The model fix has removed the reason E4 gave for stopping captain-only rounds (the chase win rate is now right for both V3 and V4), and the remaining readiness misses are mostly captain levers (first-innings declarations, 600-plus totals, follow-on enforcement). Draws remain the one miss no captain so far has closed on either model.
   - (b) Keep f6 as the research candidate and stop: f7 is not better on validation (22 against 24 within ±5% with V4), because the real validation split's first innings are shorter than train's.
   - (c) A further model step on draws (late-innings wickets, `overs81on.wicketsPer10Overs` -10.8%), before or with (a).
2. **No release decision follows from this round.** Neither f6 nor f7 is released; the holdout has not been read.

## 6. Checks

Run on the working tree of `7ab020c` (the last commit with code or data; its code is that of `5c7fe86`, and the next commit adds only this section). Branch based on `main` at `fe1690e`, Linux container, Node 22.

| Check | Command | Result |
| --- | --- | --- |
| Build | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | PASS (exit 0) |
| Type check | `NODE_OPTIONS=--max-old-space-size=4096 npm run typecheck` | PASS (exit 0) |
| Lint | `npm run lint` | PASS (exit 0) |
| Research unit tests | `npx vitest run --maxWorkers=2 tests/unit/stage-e-*.test.ts tests/unit/stage-d-*.test.ts` | PASS (12 files, 72 tests, exit 0), including the fresh-seed lists, g0 = f6 in every innings and delivery for delivery, the innings terms, J5, the step and choice rules, and the harness identity test |
| Vectors | `npm run vectors:check` | PASS (24 random-address and 8 state-hash vectors) |
| Scope | `git diff --name-only origin/main...HEAD` | PASS: only `docs/pavilion/stage-e/` (this page, `e5-analysis.json`, `fit-e5/`), `scripts/stage-e/` (`e1-red-game.ts` gains the innings-keyed lookup; `e5-*` new) and `tests/unit/stage-e-red-ball-round5.test.ts` |
| Order | registration `cf36292` before any E5 candidate ran; choice `5c7fe86` before any measurement arm | PASS |
| Holdout | every real-data reader refuses the holdout; `e5-fit.ts` also refuses validation | PASS: the holdout was not read; validation was first read after the choice was pushed |
| Fresh seeds | `e5-analyse.ts` refuses a game file with any repeat outside 60 to 69; unit test on the lists | PASS |

NOT RUN: the browser suites and `verify:09:core` (no game file changed); hosted CI runs `pr-gate` on the pull request.
