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

Not yet run.
