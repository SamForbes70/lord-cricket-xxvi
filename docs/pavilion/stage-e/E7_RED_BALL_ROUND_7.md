# Stage E slice E7: the seventh registered red-ball round, a model step on late-innings wickets (research only)

**Status: research only.** Nothing here changes the game. The game's captain (`LC_RED5_TACTICAL_CAPTAIN_V1`), `tacticalRed5Step`, the red-ball engine (`LC_RED5_01`), the generator, the probability packs, the model registry, every contract and schema, every persisted format, the world file and every default stay unchanged. The candidate f8 is research data under `docs/pavilion/stage-e/fit-e7/` and is never registered; f6 and f7 stay unreleased research models. The research captain V5 lives in `scripts/stage-e/` only and no game path can reach it. The Test holdout (2024-01-01 onward, 118 matches) is not read.

**Authority.** E6 ([E6_RED_BALL_ROUND_6.md](E6_RED_BALL_ROUND_6.md), pull request #264) measured captain V5 at q4 on f7: it met 3 of the 7 readiness measures, and its draws (23.7%) lay outside the real train interval (19.6%, 16.7 to 22.8), so the fallback registered in E6 (A9) was triggered: the next proposed round is a model step on late-innings wickets, aimed at draws, not another captain-only round. On 7 December 2026 the owner answered **"yes, start E7 with the stopping rule"**. This rests on the owner's decisions of 4 December 2026 ([OWNER_DECISIONS_2026-12-04.md](../../decisions/OWNER_DECISIONS_2026-12-04.md)): research first, a separate versioned game pull request for any game change, weather off by default, the world unchanged.

**Base.** Branch `stage-e/red-ball-round-7` from `main` at `9d3e0c3` (E6 merged as #264), 7 December 2026.

**Names.** The model step's candidate is the research name `calibrated-red-ball-04`, called **f8** in the round summary; its fitting candidates are h0 to h6 (so that they are not confused with E2's f0 to f8 or E5's g0 to g6). f7 is E5's chosen candidate `calibrated-red-ball-03` ([`fit-e5/g1-pack.json`](fit-e5/g1-pack.json), components SHA-256 `7bff87804e0a4e30f981f3abc49ee5ed08f173a45b7e016bb1ae2f930bc5fc3f`), unchanged. V5 is E6's `LC_E6_RESEARCH_RED5_CAPTAIN_V5` at its chosen point q4 (first innings 525 with 6 down or after 120 overs, cap 600; follow-on lead 300; κ 3.0), **fixed everywhere in this round: not retuned**. V1 is the game's current captain.

## Part A: registration (committed and pushed before any E7 candidate is run)

### A1. What stays fixed

E1's to E6's harness (`scripts/stage-e/e1-red-game.ts`, **unchanged in this round**: the innings-keyed sub-phase keys `RED_LATE_I<n>` it has read since E5 carry the new terms), corpus, metrics (`red-ball-metrics.ts`), splits ([`e1-splits.json`](e1-splits.json)), the real train and validation record files (E2's extraction, unchanged, kept outside the repository; train SHA-256 `7b2f916d142ef4440f87dffd8278d1ac89bf4ccd5aac0f4421e1717b2bde3aa2`), the 60 headline metrics, the ±5% tolerance, the match bootstrap (200 replicates, seed 20261204), the Wilson intervals for rare events, E3's seven readiness measures, E3's J_cap and its scales, E5's J5 and its scales, f7's every value, and captain V5 at q4. Weather is off in every arm. There is no weather arm and no team-spread arm.

### A2. Why late-innings wickets, and what may change

E6 measured V5 on f7 (repeats 80 to 89, 1,000 matches, against real train): wickets per 10 overs in overs 81 on 1.069 against 1.156 (-7.5%), fourth-innings wickets 1.103 against 1.149 (-4.0%), chase draw rate 22.0% (real 15.9%), draws 23.7% (19.6%), mean target 282 (303), chase win 36.1% (30.4%), innings victories 12.5% (18.5%), third innings declared 49.0% (35.6%). With the captain's first-innings and follow-on levers near real, E6 put the draw excess in the last part of the match, where wickets fall too slowly; a captain cannot change that.

**Where the shortfall lies.** Split by innings and by overs (E6's published V5-on-f7 game records on repeats 80 to 89 against real train; wickets per 10 overs, and overs a match in brackets):

| Innings | Real train, overs 1 to 80 | V5 on f7, overs 1 to 80 | Real train, overs 81 on | V5 on f7, overs 81 on | Gap, overs 81 on |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 0.812 (74.7) | 0.829 (78.3) | 1.070 (30.7) | 0.947 (28.6) | -11.5% |
| 2 | 0.885 (71.4) | 0.916 (77.1) | 1.142 (28.0) | 1.147 (25.6) | +0.4% |
| 3 | 1.006 (65.4) | 0.984 (67.1) | 1.231 (12.2) | 1.143 (9.3) | -7.1% |
| 4 | 1.095 (39.8) | 1.089 (48.1) | 1.633 (4.4) | 1.299 (3.6) | **-20.5%** |

The fourth innings' overs 1 to 80 already match real (-0.5%): its -4.0% comes from its late overs and from the game's longer fourth innings. So a term on the whole fourth innings is **not** justified (it would make overs 1 to 80 of the fourth innings too fast); a term on the fourth innings' **late overs** is. Innings 2's late overs already match real and are left alone. Innings 1 and 3 are short in their late overs too.

**What may change (two values, nothing else),** in E5's form (`scripts/stage-e/e7-candidate.ts`), on top of f7:

| Parameter | Where | Term | Target (train) | Bounds |
| --- | --- | --- | --- | --- |
| `late.wicket` (L) | overs 81 on of innings 1, 3 and 4 | added to the bowled and the lbw intercepts after a miss or pad (log-odds, bp), and the catch chance of a covered aerial shot or edge set to f7's late catch value plus round(2,400 x (exp(w / 10,000) - 1)) bp, where w is the innings' whole late wicket term (E5's `catchDeltaBp`), so every main way of getting out moves by about the same factor | `overs81on.wicketsPer10Overs`, every innings pooled (real 1.156) | ±5,000 |
| `late.wicketI4` (L4) | overs 81 on of innings 4 only, on top of L | the same | `inn4.overs81on.wicketsPer10Overs`, the fourth innings' late overs (real 1.633) | ±5,000 |

The late wicket term w of each innings is therefore: innings 1, f7's -1,200 plus L; innings 2, none (f7's late value); innings 3, L; innings 4, f7's +1,400 plus L plus L4. Run scoring, overs 1 to 80 of every innings, innings 2, run outs, stumpings, legality, byes and the team spread are not touched. `inn4.overs81on.wicketsPer10Overs` is computed the same way for real and game records from the records' per-innings phase counts (`lateWicketsByInnings` in `e7-fit.ts`).

**Why these two and not more.** Each is a wicket intercept with the tied catch chance, as in E5. One late term over innings 1, 3 and 4 (rather than one per innings) keeps the targets from being too noisy: innings 3's late overs are about 9 overs a match and innings 4's about 4, so a 400-match fitting run measures them to about ±5% and ±7% (one standard deviation). The fourth innings gets its own term because its late gap (-20%) is about twice the others and the chases that run past 80 overs are the ones that end in draws. No scoring term: the only run-rate miss among E6's 21 headline misses against train is `inn2.runRate` (-5.3%), which is not a late-overs figure.

### A3. Start

**h0:** f7 unchanged with both late terms 0. Its components are f7's exactly (the same SHA-256, `7bff8780...`), and it plays f7's match delivery for delivery under V5 at q4 (unit test). The pack's model id is `calibrated-red-ball-04`.

### A4. Objective J8 (train only)

J8 = sum of ((game - real train) / scale)^2 over **E5's 37 J5 terms unchanged** (E2's 29, which include `overs81on.wicketsPer10Overs`, plus wickets per 10 overs and run rate of each innings) **plus E3's 13 J_cap terms unchanged** (draws, follow-on enforced when available, first and third innings declared, first innings of 600 or more, mean target, chase win and draw rates, innings victories and the four target-band shares). 50 terms (`E7_OBJECTIVE_TERMS` in `scripts/stage-e/e7-fit.ts`), each scale as published in E5 and E3 (the half-width of the real train 95% interval, or E1's and E2's fixed scales). A term with no game figure scores 1,000,000. Why both: J5 guards the ball-by-ball fit the terms could break, and J_cap scores the match outcomes the round is aimed at (draws and chases) on the same train-interval scale. The new fourth-innings late rate is a step target but not an objective term (no published scale, and it is the noisiest figure); `inn4.wicketsPer10Overs` and `chase.draw.rate` are in J8.

### A5. Fitting seeds and driver

Each candidate plays **400 matches** on the **fitting seeds, corpus repeats 100 to 103**, V5 at q4 on both sides, run mechanically by `scripts/stage-e/e7-fit-run.sh` in two resumable parts of 200 matches (repeats 100 and 101, then 102 and 103), one part (two processes) at a time.

### A6. Step rule (`e7-fit.ts nextParams`), train figures only

E1's, E2's and E5's rule:
- **Base:** the evaluated candidate with the smallest J8 so far (ties: the later). **Step factor** f = 1, halved after each candidate whose J8 is not at or below the best before it, reset to 1 on an improvement.
- **L** moves toward its target: L += f x 10,000 x (ln real - ln game) / s_L on `overs81on.wicketsPer10Overs`.
- **E4 = L + L4** (the whole extra late term of the fourth innings) moves toward its target: E4 += f x 10,000 x (ln real - ln game) / s_4 on `inn4.overs81on.wicketsPer10Overs`; then L4 = E4 - L. Stepping the sum, not L4 alone, stops the fourth innings being moved twice when L moves.
- **Slopes:** the secant over the most recent pair of evaluated candidates that differ in that term (L, or E4), when positive and finite; otherwise the default: **0.5 for L** and **0.8 for E4**. 0.8 is E5's measured response of the fourth-innings rate to its wicket term (g0 to g1: ln(0.980 / 0.872) over 0.14, 0.83), and L reaches only about 60% of all late overs (innings 2, about 25.6 of 67 late overs a match, is excluded), so its pooled default is about 0.5.
- Each value clamped to ±5,000 and rounded to 100.

### A7. Stops

At most **six candidates after h0** (h1 to h6; 2,800 matches at most, E5's budget). Early stop after a candidate on which `overs81on.wicketsPer10Overs` lies within ±2.5% of train **and** `inn4.overs81on.wicketsPer10Overs` within ±5% of train (wider, because it rests on about a twentieth of the late overs), or when a step changes no value.

### A8. Choice (train only)

**Among every evaluated candidate, h0 included, the smallest J8** on the fitting seeds against real train (ties: the earlier candidate). `e7-fit.ts` reads the real **train** file only, refuses any argument naming validation or the holdout before anything is read, checks the file against the holdout ids, and refuses any game file that is not a `calibrated-red-ball-04` candidate on repeats 100 to 103. If h0 is chosen, f8 is f7 and the step did not help; that is reported as such and the measurement still runs. J_cap and the headline band count on the fitting seeds are reported beside J8 but are not used. The choice is committed and pushed (`E7_CHOSEN_CANDIDATE` in `e7-fit.ts` and `fit-e7/choice.json`) before any measurement arm runs and before any validation figure for E7 is computed; `e7-measure-run.sh` and `e7-analyse.ts` refuse to run while it is null.

### A9. Fresh seeds, and measurement after the choice

Earlier rounds played game records on corpus repeats 0 to 9, 20 to 23, 30 to 33, 40 to 49, 50 to 53, 60 to 69, 70 to 73, 80 to 89, 90, 95, 96 and 97 (`E7_EARLIER_ROUND_REPEATS`). E7 uses none of them: **fitting on repeats 100 to 103, measurement on repeats 110 to 119, smoke on repeat 98**. The corpus repeat is a seed suffix (`-e1r<r>`), so any whole number is reachable. A unit test checks the lists; `e7-fit.ts` refuses a game file with any repeat outside 100 to 103 and `e7-analyse.ts` one with any repeat outside 110 to 119 (both also refuse any earlier round's repeat). Every arm is run on the measurement seeds; nothing is reused from E6.

All on the measurement seeds (repeats 110 to 119), weather off, 1,000 matches each, run by `scripts/stage-e/e7-measure-run.sh` in resumable parts of 200 matches:

| Arm | Model | Captain |
| --- | --- | --- |
| `V5` (the candidate) | f8 (the chosen candidate) | V5 at q4 |
| `V5f7` (reference; isolates the model step) | f7 | V5 at q4 |
| `V1` (sets the band floor) | f8 | V1 (`tacticalRed5Step`, BALANCED) |

V1 on f7 (optional) is **not run**, to keep the measurement within about 2.5 hours and two heavy processes.

### A10. What is reported

For every arm, against real train and (after the choice is pushed) real validation: every readiness measure, every E3 captain measure, rare events with Wilson intervals, target bands with win and draw rates, the full 60-metric band count with every miss on both splits, J_cap and J8 (train). The late wicket rate of each innings (overs 81 on) and `overs81on.wicketsPer10Overs`, `inn4.wicketsPer10Overs`, the chase draw rate and third innings declared. **Reported guardrail (not part of the test):** each arm's headline count within ±5% of validation, with the change of V5 on f8 against V5 on f7 and against V1 on f8.

### A11. The readiness test (E3's, unchanged)

V5 on f8 passes when, on its 1,000-match arm against real train:
1. at least **5 of these 7** lie inside the real train 95% interval: draws, follow-on enforced when available (Wilson), first innings declared, first innings of 600 or more (Wilson), mean target, chase win rate, innings victories (each judged exactly as in E3 to E6); and
2. its headline band count within ±5% of train is at least **max(31, V1's count on the same seeds and model, less 2)**, V1 being the V1-on-f8 arm.

`readinessVerdict` in `e4-captain.ts` (unchanged) computes it through `verdicts` in `e4-analyse.ts`, called by `e7-analyse.ts` with the V1-on-f8 arm as the floor arm. The V5-on-f7 arm's verdict against the same floor is printed for reference only.

### A12. Registered stopping rule

**If V5 on f8 fails the readiness test, red-ball calibration stops:** no further red-ball model or captain rounds are proposed, the game keeps its current red-ball setup (synthetic-alpha-01 with captain V1), f6, f7 and f8 remain unreleased research models, and the project moves to plan step 5 (multi-tier world and international calendar).

**If V5 on f8 passes,** the next step is to bring the owner the plan for **one** combined versioned red-ball update for new matches only (the owner's 5 December decision); nothing is built before the owner approves that plan.

### A13. Stop conditions and deviations

Any harness error stops the round until it is explained. No step reads the holdout, and validation is not read until the choice is committed and pushed. Arms run in resumable chunks of 200 matches merged in repeat order, at most two heavy processes of this round at once; background jobs have a two-hour limit and every run script resumes from its saved parts. Any departure from this registration is reported as a deviation, with its reason, next to the results.

**Disclosure.** The terms, their placement and the default slopes were chosen from E6's published findings, from E6's V5-on-f7 and V1-on-f7 game records on repeats 80 to 89 (late wicket rates by innings and overs a match, the table in A2), from E5's published fit (the fourth-innings slope) and from the real **train** split (the late wicket rates by innings). The E6 document, which this round's author read, also prints E6's validation figures; no real validation or holdout record file was read for this registration. Because E7's seeds are fresh, the design has not seen any E7 game record. Before this registration was pushed, the unit tests in `tests/unit/stage-e-red-ball-round7.test.ts` were run: they play three matches on a test seed outside the corpus (h0 and f7, and one test parameter set that is not a fitting candidate), and no metric of them was read. A smoke run of h0 on 3 matches of corpus repeat 98 (no metric read) runs after this registration is pushed.

## Part B: results

### Fit and choice (A3 to A8)

`scripts/stage-e/e7-fit-run.sh`, run mechanically: 400 matches a candidate on the fresh fitting seeds (corpus repeats 100 to 103), V5 at q4 on both sides. Parameter files, packs, step and objective outputs: `fit-e7/`; the choice: [`fit-e7/choice.json`](fit-e7/choice.json). Real train only; no validation figure was computed for any candidate.

| Candidate | Moved from (step factor) | L (innings 1, 3, 4, overs 81 on) | L4 (innings 4, overs 81 on) | J8 (train) | J_cap (train, reported only) | Headline within ±5% of train (reported only) |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| h0 (= f7) | start | 0 | 0 | 52.4 | 22.3 | 34 |
| h1 | h0 x 1 | +2,000 | +2,300 | 41.2 | 16.6 | 37 |
| **h2** | h1 x 1 | **+1,100** | **+1,400** | **33.1** | 16.8 | 37 |

Wicket rates and draws on the fitting seeds (gap to real train in brackets):

| Measure | Real train | h0 | h1 | h2 |
| --- | ---: | ---: | ---: | ---: |
| Overs 81 on, every innings (L's target) | 1.156 | 1.045 (-9.6%) | 1.258 (+8.8%) | **1.161 (+0.4%)** |
| Overs 81 on, innings 1 | 1.070 | 0.900 (-15.9%) | 1.177 (+10.0%) | 1.031 (-3.6%) |
| Overs 81 on, innings 2 (not touched) | 1.142 | 1.105 (-3.2%) | 1.124 (-1.6%) | 1.136 (-0.6%) |
| Overs 81 on, innings 3 | 1.231 | 1.273 (+3.4%) | 1.654 (+34.3%) | 1.468 (+19.2%) |
| Overs 81 on, innings 4 (E4's target) | 1.633 | 1.157 (-29.1%) | 2.087 (+27.8%) | **1.629 (-0.3%)** |
| Fourth innings, every over | 1.149 | 1.097 (-4.5%) | 1.142 (-0.6%) | 1.120 (-2.5%) |
| Draws, per match | 19.6% | 20.8% | 14.5% | 15.8% |
| Chase draw rate | 15.9% | 19.9% | 15.0% | 15.9% |

- The default slopes under-stated the response: h1 overshot both targets. The secant step from h1 brought both back.
- **Early stop (A7) after h2:** the pooled late rate lies within ±2.5% of train (+0.4%) and the fourth innings' late rate within ±5% (-0.3%). No other candidate was run.
- **Chosen: h2** (A8: the smallest J8, 33.1, against 41.2 and 52.4). `calibrated-red-ball-04` (f8) is h2 ([`fit-e7/h2-pack.json`](fit-e7/h2-pack.json), components SHA-256 `7e36f7a50719976681f8e272f571522ad9d778c87d27eed0a334ebbdbb8f3305`), `E7_CHOSEN_CANDIDATE` in `e7-fit.ts`. Committed and pushed before any measurement arm ran and before any validation figure for E7 was computed.
- Information only (the test is judged on the measurement arm): on the fitting seeds h2 brings the chase draw rate (15.9%, real 15.9%) and the fourth innings' late overs to real, but draws (15.8%) fall below the real interval (16.7 to 22.8) and the third innings' late overs run 19% fast (one term serves innings 1, 3 and 4; innings 1 is still 3.6% slow). h0's draws on these seeds (20.8%) were inside the real interval, against 23.7% for V5 on f7 on E6's measurement seeds: a 400-match fitting run has a draw standard error of about 2 points.

### Deviations from Part A

- **One operational restart in the fit.** The container was restarted while h1's second part (repeats 102 and 103) was running; h0 and h1's first part were saved. The unfinished part (no records written) was removed, the build was re-checked (`npx tsc -b` exit 0), h1's pack was rebuilt from its saved parameters to the same components SHA-256 (`b919779...`), and the script was run again; it resumed from the saved parts. The harness is deterministic, so the replay gives the same records.
- **One operational restart in the measurement.** The background job running the arms reached the session's two-hour limit during V1's third part (V5 on f8 and V5 on f7 complete, V1's parts for repeats 110 to 113 saved). The unfinished part for repeats 114 and 115 (no records written) was removed and the script was run again; it resumed from the saved parts. The harness is deterministic, so the replay gives the same records.
- **None in the fit, the choice or the arms' content.** Every candidate and arm ran as registered, on the registered fresh seeds, in parts of 200 matches merged in repeat order, never more than two heavy processes of this round at once. The registration (`187482f`) was pushed and draft pull request #265 opened before any candidate ran; the smoke run of h0 (3 matches, repeat 98, no metric read) ran after that push. The choice (`b212f28`) was pushed before any measurement arm ran, and the real validation file was first copied into the round's data folder and read after that push.
- **V1 on f7 (optional) not run**, as registered in A9.

### Measurement (A9 and A10)

All arms on the fresh measurement seeds (repeats 110 to 119), 1,000 matches each, weather off. Summary: [`e7-analysis.json`](e7-analysis.json), produced by `scripts/stage-e/e7-analyse.ts` (real values and 95% intervals, every arm's measures, gaps, misses, rare events, late wickets by innings, J8, readiness rows and verdicts). Gaps in brackets are against real train; bold marks a readiness measure inside the real train interval.

**The model step (V5 on f8 against V5 on f7, same seeds and captain), wickets per 10 overs:**

| Measure | Real train (95%) | Real validation | V5 on f8 | V5 on f7 | V1 on f8 |
| --- | --- | ---: | ---: | ---: | ---: |
| Overs 81 on, every innings | 1.156 (1.115 to 1.199) | 1.218 | **1.183 (+2.3%)** | 1.073 (-7.2%) | 1.172 |
| Overs 81 on, innings 1 | 1.070 | 1.124 | 1.110 (+3.7%) | 0.950 (-11.2%) | 1.110 |
| Overs 81 on, innings 2 (not touched) | 1.142 | 1.174 | 1.102 (-3.5%) | 1.124 (-1.6%) | 1.116 |
| Overs 81 on, innings 3 | 1.231 | 1.587 | 1.405 (+14.1%) | 1.193 (-3.1%) | 1.339 |
| Overs 81 on, innings 4 | 1.633 | 1.418 | 1.847 (+13.1%) | 1.375 (-15.8%) | 2.178 |
| Fourth innings, every over | 1.149 (1.107 to 1.205) | 1.090 | **1.144 (-0.4%)** | 1.124 (-2.2%) | 1.157 |
| Overs 21 to 80, every innings (not touched) | 0.918 (0.886 to 0.946) | 1.009 | 0.907 | 0.904 | 0.900 |

The step does what it was registered to do for the model: late wickets move from -7.2% to +2.3% of train and fourth-innings wickets from -2.2% to -0.4%, both inside the real intervals. Innings 3's and innings 4's late overs now run fast (+14% and +13%; innings 4's late overs are about 4 overs a match, so this is the noisiest figure) and innings 1's are near real; one term serves three innings.

**The seven readiness measures and the band counts (same seeds):**

| Measure | Real train (95%) | Real validation | **V5 on f8** | V5 on f7 | V1 on f8 |
| --- | --- | --- | --- | --- | --- |
| Draws, per match | 19.6% (16.7 to 22.8) | 17.1% | **22.0%** (+12.4%) | 25.5% | 23.8% |
| Follow-on enforced when available | 47.9% (Wilson 38.2 to 57.8) | 44.4% | **40.5%** (90 of 222) | **42.7%** | 100% |
| First innings declared | 20.3% (16.8 to 23.9) | 17.9% | **18.8%** | **22.8%** | **17.6%** |
| First innings of 600 or more | 2.6% (Wilson 1.5 to 4.6) | 0.9% | **2.8%** (28 of 1,000) | **3.2%** | 0 |
| Fourth-innings target, mean | 303 (287 to 321) | 278 | 282 (-7.0%) | 283 | 230 |
| Chase win rate | 30.4% (24.7 to 35.8) | 42.0% | **32.0%** | **32.6%** | 40.6% |
| Innings victories, per match | 18.5% (15.0 to 22.0) | 19.7% | 12.7% (-31.3%) | 13.1% | **19.4%** |
| **Readiness measures inside the real train interval** | | | **5 of 7** | 4 of 7 | 2 of 7 |
| Chase draw rate | 15.9% (12.5 to 19.1) | 15.9% | 21.3% | 25.0% | 24.7% |
| Third innings declared | 35.6% (31.5 to 40.5) | 29.5% | 46.1% | 49.3% | 36.9% |
| Successful chases of 350 or more, per match | 0.7% (Wilson 0.2 to 1.9) | 1.7% | 2.6% (1.8 to 3.8) | 3.6% | 0 |
| J_cap, train / validation | | | 23.8 / 42.8 | 36.9 / 61.2 | 214.6 / 157.3 |
| J8, train | | | 46.8 | 68.5 | 242.5 |
| Headline metrics within ±5%, train / validation | | | **39** / 25 | 35 / 21 | **42** / 26 |

**What f8 changes for V5** (same seeds and captain): draws fall from 25.5% to 22.0%, now just inside the real interval (22.8%); chases drawn fall from 25.0% to 21.3% (real 15.9%); the captain objective falls from 36.9 to 23.8 on train (61.2 to 42.8 on validation), J8 from 68.5 to 46.8, and the headline count rises from 35 to 39 of 60 against train. The other readiness measures barely move: the mean target (282) and innings victories (12.7%) stay outside, as on f7. [Inference] The late terms shorten the match's last innings but do not lengthen targets or turn more follow-ons into innings wins; those depend on how much the third innings sets (third innings declared 46.1% against 35.6%, κ 3.0) and on the second innings of a follow-on.

### Every miss of V5 on f8

**The readiness measures outside the real train interval (2 of 7):** mean target 282 (287 to 321); innings victories 12.7% (15.0 to 22.0).

**Every headline metric outside ±5% of train (21):** inn3.overs.mean -5.1%; overs1to20.wicketsPer10Overs +5.9%; all.byes.per100Overs -5.5%; dismissal.runOut.share +23.4%; dismissal.stumped.share -96.8%; inn1.declared.rate -7.2%; inn2.allOut.rate +12.8%; inn3.declared.rate +29.4%; result.draw.rate +12.4%; result.inningsWin.rate -31.3%; followOn.available.rate +6.4%; chase.rate +12.6%; chase.target.mean -7.0%; chase.win.rate +5.3%; chase.draw.rate +33.9%; chase.under150.win -14.4%; chase.150to249.win -8.4%; chase.250to349.win +58.2%; teams.points.trueSd -12.7%; teams.runsPerWicketScored.trueSd -44.9%; teams.runsPerWicketConceded.trueSd +22.9%.

**Every headline metric outside ±5% of validation (35):** inn1.runs.mean +8.5%; inn3.runs.mean +7.2%; inn1.runs.p10 +18.8%; inn1.overs.mean +7.5%; inn2.overs.mean +5.3%; inn3.overs.mean +7.8%; inn1.wicketsPer10Overs -8.6%; inn3.wicketsPer10Overs -15.8%; overs21to80.wicketsPer10Overs -10.2%; all.runsPerWicket +5.7%; all.sixPct -16.6%; all.extras.per100Overs -7.1%; all.wides.per100Overs +9.1%; all.noBalls.per100Overs -24.7%; all.byes.per100Overs -13.6%; dismissal.runOut.share +24.9%; dismissal.stumped.share -97.3%; inn2.allOut.rate +8.4%; inn3.declared.rate +56.4%; result.draw.rate +28.7%; result.batFirstWin.rate +30.9%; result.batSecondWin.rate -34.3%; result.inningsWin.rate -35.4%; match.overs.mean +8.3%; lead.inn1.absMean +11.9%; followOn.available.rate +44.3%; chase.rate +10.3%; chase.win.rate -23.9%; chase.draw.rate +34.0%; chase.under150.win -15.4%; chase.150to249.win -31.3%; chase.250to349.win -35.7%; teams.points.trueSd +44.5%; teams.runsPerWicketScored.trueSd -43.4%; teams.runsPerWicketConceded.trueSd +136.9%.

**References, every headline miss against train:** V5 on f7 (25): inn3.runs.mean -5.1%; inn1.runs.p50 +5.6%; inn3.overs.mean -5.3%; overs1to20.wicketsPer10Overs +5.8%; overs81on.wicketsPer10Overs -7.2%; all.byes.per100Overs -5.7%; dismissal.runOut.share +26.6%; dismissal.stumped.share -97.0%; inn1.declared.rate +12.5%; inn2.allOut.rate +12.8%; inn3.declared.rate +38.3%; result.draw.rate +30.3%; result.batFirstWin.rate -9.4%; result.inningsWin.rate -29.1%; followOn.available.rate +21.2%; chase.rate +11.1%; chase.target.mean -6.7%; chase.win.rate +7.3%; chase.draw.rate +57.1%; chase.under150.win -17.7%; chase.150to249.win -7.4%; chase.250to349.win +64.3%; teams.points.trueSd -10.7%; teams.runsPerWicketScored.trueSd -30.0%; teams.runsPerWicketConceded.trueSd +30.1%. V1 on f8 (18): overs1to20.wicketsPer10Overs +5.8%; all.sixPct -5.3%; dismissal.runOut.share +21.7%; dismissal.stumped.share -96.2%; inn1.declared.rate -13.2%; inn2.allOut.rate +12.8%; result.draw.rate +21.6%; result.batFirstWin.rate -5.9%; followOn.available.rate +13.6%; chase.target.mean -24.1%; chase.win.rate +33.6%; chase.draw.rate +54.9%; chase.under150.win -13.2%; chase.150to249.win +7.4%; chase.250to349.win +50.1%; teams.points.trueSd -9.7%; teams.runsPerWicketScored.trueSd -47.6%; teams.runsPerWicketConceded.trueSd +23.6%. Their validation misses (V5 on f7 39, V1 on f8 34) are listed in `e7-analysis.json`.

### A11: does V5 on f8 pass the readiness test?

**No, by the registered test.**
- **Condition 1 holds:** 5 of 7 readiness measures lie inside the real train interval (draws, follow-on enforced, first innings declared, first innings of 600 or more, chase win rate), the first red-ball arm in any round to reach 5.
- **Condition 2 fails:** 39 of 60 headline metrics within ±5% of train, against a floor of **40** (max(31, V1 on f8's 42 less 2)). The step raised V1's count as well as V5's (V1 on f8 has 42; V1 on f7 had 39 on E6's seeds), which lifted the floor.

V5 on f7 on the same seeds meets 4 of 7 with 35 of 60 (not ready against the same floor); V1 on f8 meets 2 of 7.

**Reported guardrail (validation, read after the choice was pushed; not part of the test):** headline metrics within ±5% of validation: V5 on f8 **25** of 60, against V5 on f7 21 (+4) and V1 on f8 26 (-1).

### A12: the registered stopping rule applies

V5 on f8 fails the readiness test, so by A12 **red-ball calibration stops:** no further red-ball model or captain rounds are proposed, the game keeps its current red-ball setup (synthetic-alpha-01 with captain V1), f6, f7 and f8 remain unreleased research models, and the project moves to plan step 5 (multi-tier world and international calendar).

## 5. For the owner

1. **f8 and V5: not ready, by the registered test.** V5 on f8 meets condition 1 (5 of 7, a first) and misses condition 2 by one metric (39 against a floor of 40). The step does what it was built for: late wickets and fourth-innings wickets inside the real intervals, draws inside (22.0%), chases drawn down from 25.0% to 21.3%. The mean target and innings victories stay outside.
2. **The registered stopping rule applies** (A12): red-ball calibration stops here, the game keeps synthetic-alpha-01 with captain V1, and the project moves to plan step 5. This round proposes no further red-ball step. Taking f8 and V5 to a game pull request despite the failed test would be the owner's decision against the registered rule, not a pass.
3. **No release decision follows from this round.** f6, f7 and f8 are unreleased research models; the holdout has not been read.

## 6. Checks

Run on `060e546` (the last commit with code or data; the next commit adds only this section). Branch based on `main` at `9d3e0c3`, Linux container, Node 22.

| Check | Command | Result |
| --- | --- | --- |
| Build | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | PASS (exit 0) |
| Type check | `NODE_OPTIONS=--max-old-space-size=4096 npm run typecheck` | PASS (exit 0) |
| Lint | `npm run lint` | PASS (exit 0) |
| Research unit tests | `npx vitest run --maxWorkers=2 tests/unit/stage-e-*.test.ts tests/unit/stage-d-*.test.ts` | PASS (14 files, 90 tests, exit 0), including the fresh-seed lists, the fitting and measurement file guards, the train-only argument guard, h0 = f7 (same components SHA-256, and delivery for delivery through a whole match under V5 at q4), the placement of the late terms, J8, the step, stop and choice rules, and the late wicket rate by innings |
| Vectors | `npm run vectors:check` | PASS (24 random-address and 8 state-hash vectors) |
| Scope | `git diff --name-only origin/main...HEAD` | PASS: only `docs/pavilion/stage-e/` (this page, `e7-analysis.json`, `fit-e7/`), `scripts/stage-e/` (`e7-*` new; the harness is unchanged) and `tests/unit/stage-e-red-ball-round7.test.ts` |
| Order | registration `187482f` (draft #265 opened) before any candidate ran; choice `b212f28` pushed before any measurement arm and before validation was read; results `060e546` | PASS |
| Holdout | every real-data reader refuses the holdout; `e7-fit.ts` also refuses validation and any file off f8 or the fitting repeats | PASS: the holdout was not read |
| Fresh seeds | `e7-fit.ts` refuses a game file with any repeat outside 100 to 103 and `e7-analyse.ts` one outside 110 to 119, both refusing any earlier round's repeat; unit test on the lists | PASS |

NOT RUN: the browser suites and `verify:09:core` (no game file changed); hosted CI runs `pr-gate` on the pull request.
