# Stage E slice E4: the fourth registered red-ball round, captain V4 (research only)

**Status: research only.** Nothing here changes the game. The game's captain (`LC_RED5_TACTICAL_CAPTAIN_V1`), `tacticalRed5Step`, the red-ball engine (`LC_RED5_01`), the generator, the probability packs, the model registry, every contract and schema, every persisted format, the world file and every default stay unchanged. The research captain V4 lives in `scripts/stage-e/` only and no game path can reach it. The Test holdout (2024-01-01 onward, 118 matches) is not read.

**Authority.** After reading E3's results ([E3_RED_BALL_ROUND_3.md](E3_RED_BALL_ROUND_3.md), section 5, proposal 1), the owner answered "1a" on 5 December 2026: run the short V4 round, the same form as V3 with the follow-on lead lowered and κ extended, registered and measured as in E3. This rests on the owner's decisions of 4 December 2026 ([OWNER_DECISIONS_2026-12-04.md](../../decisions/OWNER_DECISIONS_2026-12-04.md), sections 8, 9 and 10): the captain's rule changes through research first and then a separate versioned game pull request for new matches only; weather stays off by default; A11 is a proposal only and the world does not change.

**Base.** Branch `stage-e/red-ball-round-4` from `main` at `701a2c3` (E3 merged as #261), 5 December 2026.

**Names.** The research captain rule is `LC_E4_RESEARCH_RED5_CAPTAIN_V4` (V4). E3's `LC_E3_RESEARCH_RED5_CAPTAIN_V3` at its chosen point g4 is V3; the game's current captain is V1. The model in every arm is E2's chosen candidate f6, the research name `calibrated-red-ball-02` (pack [`fit-e2/f6-pack.json`](fit-e2/f6-pack.json), unchanged).

## Part A: registration (committed and pushed before any V4 arm is run)

### A1. What stays fixed

E1's to E3's harness (`scripts/stage-e/e1-red-game.ts`, which gains only the `captain-v4:<point>` driver), corpus, metrics (`red-ball-metrics.ts`), splits ([`e1-splits.json`](e1-splits.json)), the real train and validation record files (E2's extraction, unchanged, kept outside the repository), the 60 headline metrics, the ±5% tolerance, the match bootstrap (200 replicates, seed 20261204), the Wilson intervals for rare events, E3's 13-term captain objective J_cap and its scales (E3 A4, `V3_OBJECTIVE_TERMS`, unchanged), and E3's seven readiness measures. f6 is not refitted. Weather is off in every arm. There is no weather arm.

### A2. The V4 rule (`scripts/stage-e/e4-captain.ts`)

V4 is V3 at g4 with two constants retuned and nothing else changed. It uses V3's own rule functions (`v3ShouldDeclare`, `v3EnforceFollowOn`) through V3's step (`researchCaptainStep`); a unit test shows that V4 with the follow-on lead at 300 and κ at 3.0 gives V3's command at every state of a whole match.

| Decision | V3 (E3, g4) | V4 (this round) |
| --- | --- | --- |
| First-innings declaration (fewer than 10 down) | at 600 or more; or at 450 or more with 6 or more down or after 150 overs | unchanged |
| Third-innings declaration (side ahead, fewer than 10 down; R = overs left in the match, V1's estimate) | never with R < 60; declare when lead >= 3.0 x R, or when R >= 90 and lead >= 450 | never with R < 60; declare when lead >= **κ** x R, or when R >= 90 and lead >= 450 |
| Second and fourth innings | never | never |
| Follow-on (lead of 200 or more) | enforce when the lead is 300 or more | enforce when the lead is **L** or more |

**Tuned:** L (follow-on lead) and κ (third-innings runs per remaining over). **Fixed:** every other V3 constant (first innings 450, 6 wickets, 150 overs, cap 600; third innings 60- and 90-over limits, big lead 450).

**Why.** E3's misses: the follow-on was enforced too rarely (29.8% against 47.9%) and so innings victories were too few (13.5% against 18.5%), and the mean target was short (279 against 303). A lower lead enforces more follow-ons; a higher κ sets bigger targets. κ = 3.0 was the top of E3's grid, so 3.5 and 4.0 are tried. The chase win rate (44.0% against 30.4%) is expected to stay high: the game's fourth-innings wickets fall about 14.5% slower than real, which is f6's, not the captain's.

### A3. The tuning grid (`V4_GRID`) and the tuning seeds

Six grid points, 2 x 3, every other constant as A2:

| Point | L (follow-on lead) | κ (third innings) |
| --- | ---: | ---: |
| p1 | 225 | 3.0 |
| p2 | 225 | 3.5 |
| p3 | 225 | 4.0 |
| p4 | 250 | 3.0 |
| p5 | 250 | 3.5 |
| p6 | 250 | 4.0 |

Plus a **V3 reference** (L 300, κ 3.0, which is E3's g4) on the same seeds, reported beside the grid and **not eligible** for the choice.

Each point and the reference play **400 matches** on the **tuning seeds, corpus repeats 30 to 33**, f6, the captain on both sides, run mechanically by `scripts/stage-e/e4-tune-run.sh`, one run (two processes) at a time.

### A4. The tuning objective (train only)

E3's J_cap, unchanged: J_cap = sum of ((game - real train) / scale)^2 over 13 terms (draws, follow-on enforced when available, first and third innings declared, first innings of 600 or more, mean target, chase win and draw rates, innings victories, and the four target-band shares), each scale the half-width of the real train split's 95% interval (E3 A4 lists them). `scripts/stage-e/e4-tune.ts` reads the real **train** file only and refuses any other split.

### A5. The choice

**Among p1 to p6, the point with the smallest J_cap** on the tuning seeds is V4 (ties: the earlier point). The V3 reference cannot be chosen. The choice is committed and pushed (`V4_CHOSEN_POINT` in `e4-captain.ts`) before any measurement arm runs and before any validation figure for V4 is computed.

### A6. Fresh seeds, and measurement after the choice

**Fresh seeds (the fix for E3's disclosed leakage).** E3 set its fixed constants after looking at E2's game records on the same seeds its measurement then used. The red-ball rounds so far have played game records on corpus repeats 0 to 9 (E1, E2 and E3 measurement), 20 to 23 (E1 and E2 fitting, E3 tuning) and 90 (E3 smoke) (`EARLIER_ROUND_REPEATS`). E4's grid values were set after looking at E3's results on repeats 0 to 9 and 20 to 23, so E4 uses none of them: **tuning on repeats 30 to 33, measurement on repeats 40 to 49, smoke on repeat 95**. No earlier round's game record used any of these (a unit test checks the lists; the analysis refuses a game file whose repeats are not fresh). Every reference arm is therefore re-run on the fresh seeds; nothing is reused from E2 or E3.

All on f6, the measurement seeds, weather off:

| Arm | Captain | Matches | Repeats |
| --- | --- | ---: | --- |
| V4 | the chosen grid point | 1,000 | 40 to 49 |
| V3 reference | V3 (g4), re-run | 1,000 | 40 to 49 |
| Current captain reference | V1 (`tacticalRed5Step`, BALANCED), re-run | 1,000 | 40 to 49 |
| V4 with A11 k = 2 (information only) | V4 | 500 | 40 to 44 |
| V4 with k = 0 (reference for the line above) | V4 | 500 | the V4 arm's repeats 40 to 44 |

A11 uses E2's red-ball offset (`withRedTeamSpread`, unchanged; club offsets -3 to +3 at k = 2). Another piece of work is building the k = 2 game pull request in parallel; this round does not touch it, and the k = 2 arm here is information only, with no proposal rule.

### A7. What is reported

For V4, V3 and V1, against real train and validation: every readiness measure, every E3 captain measure, rare events with Wilson intervals, target bands with win and draw rates, the full 60-metric band count with every miss listed on both splits, and J_cap on the measurement records. For k = 2 against k = 0: the team-spread true SDs, innings victories, draws, the readiness measures and the band count with every miss.

### A8. Whether V4 is ready for the game pull request (registered test, E3's, not loosened)

V4 is proposed as ready for the separate, versioned game pull request when, on its 1,000-match arm against real train:
1. at least **5 of these 7** lie inside the real train 95% interval: draws, follow-on enforced when available (Wilson), first innings declared, first innings of 600 or more (Wilson), mean target, chase win rate, innings victories (each judged exactly as in E3; the intervals are the same real train intervals); and
2. its headline band count against train is at least **31 of 60**, or the current captain's count on the same seeds less 2 if that is higher (E3 set 31 as V1's 33 less 2 on E3's seeds; on fresh seeds the floor can rise with V1 but never falls below 31).

Otherwise it is not proposed, and the misses are listed. The test is a proposal to the owner, not an owner gate. `readinessVerdict` in `e4-captain.ts` computes it.

### A9. Stop conditions and deviations

Any harness error stops the round until it is explained. No step reads the holdout, and validation is not read until the choice is committed. Arms run in chunks of 200 matches merged in repeat order, at most two heavy processes of this round at once on a shared machine. Any departure from this registration is reported as a deviation, with its reason, next to the results.

**Disclosure.** The grid values were chosen from E3's published results (game records on repeats 0 to 9 and 20 to 23, and E3's validation figures for V1 to V3), which is why every E4 seed is fresh. No real validation or holdout record was looked at for this registration. The unit tests in `tests/unit/stage-e-red-ball-captain-v4.test.ts`, which play one V4 match on a test seed outside the corpus, and a smoke run of p1 on 3 matches of corpus repeat 95 (no metric read) run after this registration is pushed.

## Part B: results

### Tuning and choice (A3 to A5)

`scripts/stage-e/e4-tune-run.sh`, run mechanically: 400 matches a point on the fresh tuning seeds (corpus repeats 30 to 33), f6, the captain on both sides. Output: [`tune-e4/choice.json`](tune-e4/choice.json). Real train only; no validation figure was computed for any point.

| Point | L | κ | J_cap (train) | Headline within ±5% of train | Follow-on enforced | Draws | Mean target | Chase win | Chase draw | Innings victories |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| p1 | 225 | 3.0 | 36.3 | 27 | 67.7% | 19.0% | 268 | 47.3% | 18.7% | 13.8% |
| p2 | 225 | 3.5 | 27.7 | 25 | 67.7% | 25.5% | 278 | 40.2% | 26.4% | 13.8% |
| p3 | 225 | 4.0 | 38.7 | 26 | 67.7% | 28.8% | 285 | 38.6% | 29.9% | 13.8% |
| p4 | 250 | 3.0 | 26.4 | 28 | 50.8% | 19.0% | 278 | 45.4% | 18.6% | 13.0% |
| **p5** | 250 | 3.5 | **20.7** | 26 | 50.8% | 25.5% | 288 | 38.3% | 26.1% | 13.0% |
| p6 | 250 | 4.0 | 30.4 | 28 | 50.8% | 28.5% | 295 | 36.7% | 29.3% | 13.0% |
| V3 reference (not eligible) | 300 | 3.0 | 28.4 | 28 | 29.2% | 18.8% | 287 | 43.6% | 17.9% | 11.3% |

Real train: follow-on enforced 47.9%, draws 19.6%, mean target 303, chase win 30.4%, chase draw 15.9%, innings victories 18.5%.

**Chosen: p5** (follow-on lead 250, κ 3.5; every other constant as V3 at g4). `LC_E4_RESEARCH_RED5_CAPTAIN_V4` means V4 at p5 (`V4_CHOSEN_POINT`). Committed and pushed before any measurement arm ran.

- κ 3.5 lies inside the grid (4.0 was tried and is worse), so the edge problem of E3 does not recur.
- On the tuning seeds, a lead of 250 brings the follow-on near real (50.8%); 225 overshoots (67.7%).
- Higher κ moves the target and the chase win rate toward real but raises draws (chasing sides block out longer targets): at p5 draws are 25.5% and the chase draw rate 26.1%, both above real. Innings victories stay near 13% at every point, below real 18.5%: the extra enforced follow-ons do not turn into innings wins often enough.

### Deviations from Part A

- **None in the tuning, the choice or the arms' content.** Every arm ran as registered, on the registered fresh seeds, in chunks of 200 matches merged in repeat order, never more than two heavy processes of this round at once. The choice (`5bcf083`) was pushed before any measurement arm ran; validation was first read by `e4-analyse.ts` after all arms finished.
- **One operational restart.** The background job running the arms reached the session's two-hour limit during the V1 reference arm (after its parts for repeats 40 to 45 were saved) and was stopped. It was restarted once and resumed from the saved parts; the chunk for repeats 46 and 47, which had finished just before the stop, was removed and replayed. The harness is deterministic (fixed seeds, no unseeded randomness), so the replay gives the same records.
- **Arm labels.** In [`e4-analysis.json`](e4-analysis.json) the arms are `V4`, `V3`, `V1`, `V4k0` (the V4 arm's first 500 matches, repeats 40 to 44) and `V4k2`.

### Measurement (A6 and A7)

f6, the fresh measurement seeds (repeats 40 to 49), weather off. Summary: [`e4-analysis.json`](e4-analysis.json), produced by `scripts/stage-e/e4-analyse.ts` (real values and 95% intervals, every arm's measures, gaps, misses, rare events, readiness rows and verdicts). Gaps in brackets are against real train.

| Measure | Real train (95%) | Real validation | V1 (current) | V3 (re-run) | **V4 (p5)** |
| --- | --- | --- | --- | --- | --- |
| Draws, per match | 19.6% (16.7 to 22.8) | 17.1% | 23.8% (+21.6%) | 23.8% (+21.6%) | **28.5%** (+45.7%) |
| Follow-on available, per match | 20.9% (17.2 to 24.8) | 15.4% | 15.4% | 13.5% | 13.5% (-35.3%) |
| Follow-on enforced when available | 47.9% (Wilson 38.2 to 57.8) | 44.4% | 100% (154 of 154) | 33.3% (45 of 135) | **55.6%** (75 of 135) |
| First innings declared | 20.3% (16.8 to 23.9) | 17.9% | 10.6% | 19.3% | **19.3%** (-4.8%) |
| First-innings declaration, mean runs | 520 | 477 | 553 | 488 | 488 |
| Third innings declared | 35.6% (31.5 to 40.5) | 29.5% | 37.9% | 42.4% | 34.3% (-3.6%) |
| First innings of 600 or more | 2.6% (Wilson 1.5 to 4.6) | 0.9% | 0 | 2.7% | **2.7%** (27 of 1,000) |
| First innings, mean runs | 348 (338 to 362) | 324 | 311 | 304 | 304 (-12.8%) |
| Chases, per match | 73.7% (69.3 to 77.4) | 75.2% | 76.5% | 82.2% | 80.6% (+9.4%) |
| Fourth-innings target, mean | 303 (287 to 321) | 278 | 232 | 277 | **277** (-8.9%) |
| Chase win rate | 30.4% (24.7 to 35.8) | 42.0% | 53.7% | 47.3% | **43.1%** (+41.9%) |
| Chase draw rate | 15.9% (12.5 to 19.1) | 15.9% | 23.7% | 23.1% | 29.2% (+83.0%) |
| Innings victories, per match | 18.5% (15.0 to 22.0) | 19.7% | 17.8% | 13.0% | **14.4%** (-22.1%) |
| Targets under 150 / 150 to 249 / 250 to 349 / 350 or more, share of chases | 20.6 / 14.8 / 21.2 / 43.4% | 25.0 / 10.2 / 29.5 / 35.2% | 23.5 / 17.8 / 58.7 / 0% | 18.4 / 20.7 / 30.4 / 30.5% | 20.0 / 18.9 / 26.2 / 35.0% |
| Chase win rate, targets 250 to 349 / 350 or more | 12.5% / 2.0% | 30.8% / 6.5% | 34.2% / none | 34.2% / 19.9% | 29.1% / 12.8% |
| Drawn chases of 350 or more, of such chases | 13.6% | 19.4% | none | 17.5% | 31.9% |
| Successful chases of 350 or more, per match | 0.7% (Wilson 0.2 to 1.9) | 1.7% | 0 | 5.0% | 3.6% (2.6 to 4.9) |
| J_cap, train / validation | | | 245.0 / 170.7 | 39.6 / 35.6 | 39.9 / 43.6 |
| Headline metrics within ±5%, train / validation | | | 35 / 26 | 34 / 25 | **34** / 25 |
| A8 measures inside the real train interval | | | 1 of 7 | 2 of 7 | **3 of 7** |

**What V4 changes against V3** (same seeds; the first innings are identical because the first-innings rule is unchanged): the follow-on is now inside the real interval (55.6% against 33.3%), third-innings declarations are near real (34.3% against 42.4%), the chase win rate falls (43.1% against 47.3%), successful 350-plus chases fall (3.6% against 5.0% a match) and targets of 350 or more rise (35.0% of chases against 30.5%). The price is draws: the higher κ sets targets the chasing side blocks out, so draws rise from 23.8% to 28.5% and drawn chases from 23.1% to 29.2%. The mean target does not move (277). Innings victories rise only from 13.0% to 14.4%: the game makes fewer follow-ons available than real (13.5% of matches against 20.9%), so enforcing more of them adds few innings wins.

**V3 on fresh seeds.** V3 met 3 of 7 on E3's seeds (repeats 0 to 9, draws 22.0%) and meets 2 of 7 here (draws 23.8%, just outside the real interval's 22.8%); its J_cap is 39.6 against 35.9. The difference is within the sampling noise of a 1,000-match arm, but it is the direction the leakage E3 disclosed would predict, and it shows the value of fresh seeds.

### Every miss of V4

**The A8 measures outside the real train interval (4 of 7):**
- **Draws: 28.5%** (real 19.6%, 16.7 to 22.8; validation 17.1%). Worse than V3 (23.8%) and V1 (23.8%). [Inference] κ 3.5 sets bigger targets with less time left; with the game's slow fourth-innings wickets the chasing side survives, so more chases are drawn (29.2% against 15.9% real; 31.9% of 350-plus chases against 13.6%).
- **Mean target: 277** (real 303, 287 to 321; validation 278). Unchanged from V3. The 350-plus share rose but the 150 to 349 shares stay high, and the follow-on, now enforced more, turns some long targets into innings wins or short fourth-innings targets.
- **Chase win rate: 43.1%** (real train 30.4%, 24.7 to 35.8; validation 42.0%). Better than V3 (47.3%) and V1 (53.7%) but well outside. [Inference] Mostly f6: fourth-innings wickets fall 14.5% slower than real (`inn4.wicketsPer10Overs`), as in E3; no captain constant closes this.
- **Innings victories: 14.4%** (real 18.5%, 15.0 to 22.0). V1, which always enforces, is inside (17.8%). [Inference] Follow-ons are available in 13.5% of matches against 20.9% real (the game's first innings are about 13% short, so fewer leads of 200 or more), which caps what any follow-on rule can give.

**Other captain measures outside ±5% of train:** chase draw rate 29.2% (+83.0%), follow-on available 13.5% (-35.3%), chases per match 80.6% (+9.4%), side batting first winning -39.8% and side batting second +32.0%, chase win rate 150 to 249 +31.6% and 250 to 349 +133.2%.

**V4, every headline metric outside ±5% of train (26 of 60):** inn1.runs.mean -12.8%; inn1.runs.sd -7.0%; inn1.runs.p10 -20.2%; inn1.runs.p50 -12.1%; inn1.runs.p90 -17.1%; inn1.overs.mean -6.5%; inn1.runRate -6.6%; inn1.wicketsPer10Overs +6.8%; inn4.wicketsPer10Overs -14.5%; dismissal.runOut.share +25.0%; dismissal.stumped.share -97.2%; inn2.allOut.rate +12.8%; result.draw.rate +45.7%; result.batFirstWin.rate -39.8%; result.batSecondWin.rate +32.0%; result.inningsWin.rate -22.1%; followOn.available.rate -35.3%; chase.rate +9.4%; chase.target.mean -8.9%; chase.win.rate +41.9%; chase.draw.rate +83.0%; chase.150to249.win +31.6%; chase.250to349.win +133.2%; teams.points.trueSd +8.0%; teams.runsPerWicketScored.trueSd -45.4%; teams.runsPerWicketConceded.trueSd +39.4%.

**V4, every headline metric outside ±5% of validation (35 of 60):** inn1.runs.mean -6.3%; inn3.runs.mean +15.7%; inn1.runs.sd -7.6%; inn1.runs.p50 -10.5%; inn1.runs.p90 -10.7%; inn2.overs.mean +5.5%; inn3.overs.mean +16.9%; inn1.runRate -7.4%; inn3.wicketsPer10Overs -15.7%; inn4.wicketsPer10Overs -9.9%; overs21to80.wicketsPer10Overs -8.5%; overs81on.wicketsPer10Overs -7.2%; all.sixPct -15.4%; all.extras.per100Overs -7.2%; all.wides.per100Overs +6.2%; all.noBalls.per100Overs -24.1%; all.byes.per100Overs -12.9%; dismissal.runOut.share +26.5%; dismissal.stumped.share -97.6%; inn1.declared.rate +7.5%; inn2.allOut.rate +8.4%; inn3.declared.rate +16.5%; result.draw.rate +66.7%; result.batFirstWin.rate -18.7%; result.batSecondWin.rate -10.2%; result.inningsWin.rate -26.8%; match.overs.mean +8.1%; lead.inn1.absMean +9.0%; followOn.available.rate -12.3%; chase.rate +7.2%; chase.draw.rate +83.3%; chase.250to349.win -5.3%; teams.points.trueSd +78.9%; teams.runsPerWicketScored.trueSd -44.0%; teams.runsPerWicketConceded.trueSd +168.6%.

The first-innings runs, run outs, stumpings, fourth-innings wickets and team-spread misses are f6's (V1 and V3 show them on the same seeds); a captain cannot close them. V3's and V1's full miss lists on these seeds are in `e4-analysis.json`.

### A11 k = 2 with V4 (information only; no proposal rule; the world is not changed)

V4 on repeats 40 to 44, k = 0 (the V4 arm's first 500 matches) against k = 2 (500 matches):

| Measure | Real train (95%) | Real validation | V4, k = 0 | V4, k = 2 |
| --- | --- | --- | --- | --- |
| Runs per wicket scored, true SD between teams | 5.55 (4.55 to 7.36) | 5.40 | 1.91 | 4.83 |
| Runs per wicket conceded, true SD | 5.74 (4.46 to 8.53) | 2.98 | 7.86 | 11.35 |
| Points per match, true SD | 0.137 (0.107 to 0.175) | 0.083 | 0.148 | 0.180 |
| Innings victories, per match | 18.5% (15.0 to 22.0) | 19.7% | 14.8% | **21.6%** |
| Draws, per match | 19.6% (16.7 to 22.8) | 17.1% | 26.8% | 24.2% |
| Follow-on available / enforced when available | 20.9% / 47.9% | 15.4% / 44.4% | 14.4% / 52.8% | 16.8% / 61.9% |
| Chase win rate | 30.4% | 42.0% | 43.0% | 43.7% |
| Mean target | 303 | 278 | 279 | 274 |
| A8 measures inside the real train interval | | | 3 of 7 | 3 of 7 |
| Headline within ±5%, train / validation | | | 30 / 28 | 30 / 27 |
| J_cap, train / validation | | | 32.8 / 39.3 | 26.4 / 26.9 |

With k = 2, V4's innings victories move inside the real interval (21.6%) and runs per wicket scored is inside (4.83), but the follow-on is enforced too often (61.9%, above the Wilson interval's 57.8%) and draws stay high (24.2%), so it is still 3 of 7 (first-innings declarations, 600-plus first innings and innings victories). Runs per wicket conceded (11.35) and points per match (0.180) are above their real intervals. 500-match arms carry about ±3.6 points of sampling noise on draws and innings victories.

**k = 2, every headline metric outside ±5% of train (30):** inn1.runs.mean -14.3%; inn1.runs.sd -5.3%; inn1.runs.p10 -25.1%; inn1.runs.p50 -13.6%; inn1.runs.p90 -17.1%; inn1.overs.mean -7.8%; inn1.runRate -7.0%; inn1.wicketsPer10Overs +8.0%; inn4.wicketsPer10Overs -14.3%; overs1to20.wicketsPer10Overs +5.7%; all.sixPct -7.0%; all.wides.per100Overs -6.0%; dismissal.runOut.share +24.0%; dismissal.stumped.share -97.5%; inn1.declared.rate -10.2%; inn2.allOut.rate +12.8%; inn3.declared.rate -10.2%; result.draw.rate +23.7%; result.batFirstWin.rate -34.0%; result.batSecondWin.rate +36.4%; result.inningsWin.rate +16.9%; lead.inn1.absMean +8.8%; followOn.available.rate -19.5%; chase.target.mean -9.7%; chase.win.rate +43.9%; chase.draw.rate +64.2%; chase.250to349.win +136.1%; teams.points.trueSd +31.7%; teams.runsPerWicketScored.trueSd -13.0%; teams.runsPerWicketConceded.trueSd +97.6%.

**k = 2, every headline metric outside ±5% of validation (33):** inn1.runs.mean -8.0%; inn3.runs.mean +11.5%; inn1.runs.sd -5.9%; inn1.runs.p10 -9.0%; inn1.runs.p50 -12.0%; inn1.runs.p90 -10.7%; inn2.overs.mean +5.1%; inn3.overs.mean +15.9%; inn1.runRate -7.8%; inn3.wicketsPer10Overs -15.7%; inn4.wicketsPer10Overs -9.7%; overs21to80.wicketsPer10Overs -8.6%; overs81on.wicketsPer10Overs -5.7%; all.sixPct -19.9%; all.extras.per100Overs -7.8%; all.noBalls.per100Overs -23.4%; all.byes.per100Overs -10.0%; dismissal.runOut.share +25.5%; dismissal.stumped.share -97.8%; inn2.allOut.rate +8.4%; inn3.declared.rate +8.6%; result.draw.rate +41.6%; result.batFirstWin.rate -10.9%; result.batSecondWin.rate -7.3%; result.inningsWin.rate +9.9%; match.overs.mean +5.6%; lead.inn1.absMean +23.2%; followOn.available.rate +9.2%; chase.draw.rate +64.4%; chase.150to249.win -22.4%; teams.points.trueSd +118.0%; teams.runsPerWicketScored.trueSd -10.6%; teams.runsPerWicketConceded.trueSd +280.9%.

The k = 0 reference's misses (30 on train, 32 on validation) are in `e4-analysis.json`.

### A8: is V4 ready for the game pull request?

**No, by the registered test.** Condition 2 holds: 34 of 60 within ±5% of train, against a floor of 33 (the current captain's 35 on the same seeds, less 2; above E3's 31). Condition 1 fails: only **3 of 7** readiness measures lie inside the real train interval (follow-on enforced, first-innings declarations, 600-plus first innings), against the 5 required. The four outside are draws (28.5%), the mean target (277), the chase win rate (43.1%) and innings victories (14.4%).

## 5. Proposed owner decisions

1. **Captain V4: not ready for the game pull request (registered test: 3 of 7, needs 5).** No captain tried so far reaches 5: on these fresh seeds V1 meets 1, V3 2 and V4 3. The captain's levers now trade one miss for another: a higher κ lowers the chase win rate but raises draws; a lower follow-on lead brings the follow-on to real but adds few innings wins. The misses that remain come mostly from f6 (fourth-innings wickets 14.5% too slow; first innings 13% short, so follow-ons are available in 13.5% of matches against 20.9%). Recommendation:
   - **(a) Do not run a V5 captain-only round** (proposed). Another constant sweep would move draws and chase wins against each other on the same model.
   - **(b) Next research step on the model, not the captain** (proposed): a registered f6 refit or a red-ball fourth-innings and first-innings term aimed at `inn4.wicketsPer10Overs` and `inn1.runs.mean`, with V4 then re-measured on fresh seeds. That is a separate owner decision.
   - (c) If the owner wants a better captain in the game now, accepting misses: V4 is the closest captain so far on the readiness measures and on the follow-on (the game's V1 enforces 100%), but its draws are worse than V1's and V3's. That would be an owner decision against the registered test, not a pass.
   - (d) Keep the current captain.
2. **A11 k = 2 (information only):** with V4 it brings innings victories and runs per wicket scored inside their real intervals but pushes the follow-on above its interval and leaves draws high; it does not lift V4 to 5 of 7. This does not change E3's A9 result for k = 2; the k = 2 game pull request is separate work.
3. **f6 (`calibrated-red-ball-02`) release** remains the open E2 decision; this round does not change f6 or read the holdout.

## 6. Checks

Run on `88add29` (the last commit with code or data; the next commit adds only this section). Branch based on `main` at `701a2c3`, Linux container, Node 22.

| Check | Command | Result |
| --- | --- | --- |
| Build | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | PASS (exit 0) |
| Type check | `NODE_OPTIONS=--max-old-space-size=4096 npm run typecheck` | PASS (exit 0) |
| Lint | `npm run lint` | PASS (exit 0) |
| Research unit tests | `npx vitest run --maxWorkers=2 tests/unit/stage-e-*.test.ts tests/unit/stage-d-*.test.ts` | PASS (11 files, 65 tests, exit 0), including the V4 grid, fresh-seed lists, choice rule, readiness verdict, the V3 identity at lead 300 and κ 3.0, and a V4 match through the harness |
| Vectors | `npm run vectors:check` | PASS (24 random-address and 8 state-hash vectors) |
| Scope | `git diff --name-only origin/main...HEAD` | PASS: only `docs/pavilion/stage-e/` (this page, `e4-analysis.json`, `tune-e4/choice.json`), `scripts/stage-e/` (`e1-red-game.ts` gains the `captain-v4` driver; `e4-*` new) and `tests/unit/stage-e-red-ball-captain-v4.test.ts` |
| Order | registration `29f9b8c` before any V4 run; choice `5bcf083` before any measurement arm | PASS |
| Holdout | every real-data reader refuses the holdout; `e4-tune.ts` also refuses validation | PASS: the holdout was not read; validation was first read after the choice was pushed |
| Fresh seeds | `e4-analyse.ts` refuses a game file with an earlier round's repeat; unit test on the lists | PASS |

NOT RUN: the browser suites and `verify:09:core` (no game file changed); hosted CI runs `pr-gate` on the pull request.
