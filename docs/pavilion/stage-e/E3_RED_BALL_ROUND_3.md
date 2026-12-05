# Stage E slice E3: the third registered red-ball round, captain V3 and milder team spread (research only)

**Status: research only.** Nothing here changes the game. The game's captain (`LC_RED5_TACTICAL_CAPTAIN_V1`), `tacticalRed5Step`, the red-ball engine (`LC_RED5_01`), the generator, the probability packs, the model registry, every contract and schema, every persisted format, the world file and every default stay unchanged. The research captain V3 lives in `scripts/stage-e/` only and no game path can reach it. The Test holdout (2024-01-01 onward, 118 matches) is not read.

**Authority.** After reading E2's results ([E2_RED_BALL_ROUND_2.md](E2_RED_BALL_ROUND_2.md), section 6, proposals 2 and 3), the owner answered "1 yes" on 5 December 2026: run one more research step, a captain V3 with retuned constants, registered and measured as in E2, and measure the A11 team-spread offset at milder strengths (k = 1.5 and k = 2). This rests on the owner's decisions of 4 December 2026 ([OWNER_DECISIONS_2026-12-04.md](../../decisions/OWNER_DECISIONS_2026-12-04.md), sections 8, 9 and 10): the captain's rule is to change, through research first and then a separate versioned game pull request for new matches only; weather stays off by default; A11 is a proposal only and the world does not change.

**Base.** Branch `stage-e/red-ball-round-3` from `main` at `a381ff9` (E2 merged as #259), 5 December 2026.

**Names.** The research captain rule is `LC_E3_RESEARCH_RED5_CAPTAIN_V3` (V3). E2's research rule `LC_E2_RESEARCH_RED5_CAPTAIN_V2` is V2; the game's current captain is V1. The model in every arm is E2's chosen candidate f6, the research name `calibrated-red-ball-02` (pack [`fit-e2/f6-pack.json`](fit-e2/f6-pack.json), components SHA-256 `532b3d86b96d56304d1244800f0111a2decc288d8723bffafbb2519dfa2f90f5`), unchanged.

## Part A: registration (committed and pushed before any V3 arm is run)

### A1. What stays fixed

E1's and E2's harness (`scripts/stage-e/e1-red-game.ts`), corpus, metrics (`red-ball-metrics.ts`), splits ([`e1-splits.json`](e1-splits.json)), real train and validation record files (E2's extraction, unchanged, kept outside the repository), the 60 headline metrics, the ±5% tolerance, the match bootstrap (200 replicates, seed 20261204) and the Wilson intervals for rare events. f6 is not refitted. Weather is off in every arm (owner decision 9); there is no weather arm.

### A2. The V3 rule (`scripts/stage-e/e3-captain.ts`)

V3 is V1 with profile BALANCED in every decision except declarations and the follow-on, which it replaces, as V2 did. It runs through the same step as V2 (`researchCaptainStep`; a unit test shows that with V2's rules it gives V2's command at every state of a whole match). R is V1's own estimate of the overs left in the match (`remainingMatchOvers`, unchanged from E2).

| Decision | V1 (game) | V2 (E2 research) | V3 (this round) |
| --- | --- | --- | --- |
| First-innings declaration (fewer than 10 down) | at 560 runs, or 480 from day 3 | at 650 or more, or 450 or more with fewer than 270 overs left | at **600** or more; or at **A** or more when **6 or more** wickets are down or the innings has lasted **150 overs** or more |
| Third-innings declaration (side ahead overall, fewer than 10 down) | lead 320 (day 4) or 260 (day 5) with 50 overs left, and a day-5 fallback | R >= 60 and lead >= c x R (c = match run rate + 0.5, clamped 3.0 to 4.5), or R >= 90 and lead >= 500 | never with R < **60**; declare when lead >= **κ** x R, or when R >= **90** and lead >= **B** |
| Second and fourth innings | never | never | never |
| Follow-on (lead of 200 or more) | in practice always | when at most 230 overs remain, or lead 300 or more and the side following on lasted under 75 overs | when the lead is **300** or more; otherwise bat again |

**Tuned:** A (first-innings declaration score), κ (third-innings runs per remaining over), B (third-innings big lead). **Fixed at registration:** the 600 cap, 6 wickets, 150 overs, the 60- and 90-over limits and the follow-on lead of 300.

**Why this form** (from E2's V2 diagnosis):
- **Follow-on.** V2's time condition (at most 230 overs left) fired in most follow-on cases, so V2 enforced 88%. In the real train split, enforcement does not rise as the match runs on: it rises with the lead (200 to 299: 16 of 55; 300 to 399: 23 of 34; 400 or more: 7 of 7). V3 drops the time condition and decides on the lead alone. A lead of 300 was the best single threshold on the real train decisions (agreement 72% of the 96 cases; every lead-and-overs rule tried did no better), and on E2's V2 follow-on cases it would have enforced 47%.
- **First-innings declarations.** Real first innings are declared at a median 527 runs with 7 down (train: 10th to 90th percentile 428 to 599 runs, 4 to 9 wickets, 120 to 164 overs). V1 declares only at 560 (or 480 from day 3) and V2 only at 650 or late, so both declare too rarely (10.8% and 7.9% against 20.3%), and V2 lets 7.1% of first innings pass 600 (real 2.6%). V3 declares once the tail is in or the innings is long, and caps at 600, so a 600 is still possible but only for a side that reaches it with five or fewer down inside 150 overs.
- **Third-innings declarations.** V2's c of 3.0 to 4.5 runs an over set targets the game's chasing sides block out, and drew 30.9% of chases (real 15.9%). V3 uses a fixed rate κ of 2.5 or 3.0 (real declared leads over the overs then left, taking 450 overs less those bowled: median 2.8), and a big-lead trigger of 400 or 450 (real declared leads: median 421) in place of V2's 500.

**Disclosure.** The fixed constants were chosen before registration by looking at the real **train** split and at E2's published V1 and V2 game records (measurement seeds, repeats 0 to 9), which are game data, not real data. No validation or holdout record was looked at. The V3 measurement uses the same game seeds as E2's V1 and V2 arms, so that the three captains are compared on identical matches; the follow-on threshold therefore saw those seeds' V2 follow-on cases (only their leads and innings lengths).

### A3. The tuning grid (`V3_GRID`)

Eight grid points, 2 x 2 x 2, every other constant as A2:

| Point | A (first innings) | κ (third innings) | B (big lead) |
| --- | ---: | ---: | ---: |
| g1 | 450 | 2.5 | 400 |
| g2 | 450 | 2.5 | 450 |
| g3 | 450 | 3.0 | 400 |
| g4 | 450 | 3.0 | 450 |
| g5 | 500 | 2.5 | 400 |
| g6 | 500 | 2.5 | 450 |
| g7 | 500 | 3.0 | 400 |
| g8 | 500 | 3.0 | 450 |

Each point plays **400 matches** on the **tuning seeds** (corpus repeats 20 to 23; E2 fitted on repeats 20 and 21, and no measurement seed is among them), f6, V3 on both sides, run mechanically by `scripts/stage-e/e3-tune-run.sh`. 400 rather than E2's 200 because the captain measures are rates on few cases (a follow-on is available in about one match in five).

### A4. The tuning objective (train only)

J_cap = sum of ((game - real train) / scale)^2 over 13 terms (`V3_OBJECTIVE_TERMS`). Each scale is the half-width of the real train split's match-bootstrap 95% interval (E2's bootstrap), and for first innings of 600 or more the half-width of its Wilson 95% interval:

| Term | Real train (95% interval) | Scale |
| --- | --- | ---: |
| Draws, per match | 19.6% (16.7 to 22.8) | 0.0305 |
| Follow-on enforced when available | 47.9% (bootstrap 38.4 to 56.6; Wilson 38.2 to 57.8) | 0.0912 |
| First innings declared | 20.3% (16.8 to 23.9) | 0.0357 |
| Third innings declared | 35.6% (31.5 to 40.5) | 0.0452 |
| First innings of 600 or more, of completed first innings | 2.6% (Wilson 1.5 to 4.6) | 0.0152 |
| Fourth-innings target, mean | 303 (287 to 321) | 17.14 |
| Chase win rate | 30.4% (24.7 to 35.8) | 0.0553 |
| Chase draw rate | 15.9% (12.5 to 19.1) | 0.0329 |
| Innings victories, per match | 18.5% (15.0 to 22.0) | 0.0349 |
| Targets under 150, share of chases | 20.7% (16.1 to 25.2) | 0.0457 |
| Targets 150 to 249 | 14.8% (10.8 to 18.6) | 0.0391 |
| Targets 250 to 349 | 21.2% (17.6 to 25.3) | 0.0386 |
| Targets of 350 or more | 43.4% (38.2 to 49.0) | 0.0541 |

`scripts/stage-e/e3-tune.ts` reads the real **train** file only and refuses any other split.

### A5. The choice

**The grid point with the smallest J_cap** on the tuning seeds is V3 (ties: the earlier point). The choice is committed and pushed before any measurement arm runs and before any validation figure for V3 is computed.

### A6. Measurement after the choice

All on f6, the measurement seeds (repeats 0 to 9, or 0 to 4), weather off:

| Arm | Captain | Matches | How |
| --- | --- | ---: | --- |
| V3 | the chosen grid point | 1,000 (repeats 0 to 9) | new run |
| V2 reference | V2 | 1,000 | E2's records (`m-captain-v2`), reused |
| V1 reference | V1 | 1,000 | E2's records (`m-captain`), reused |
| A11 k = 1.5 | V3 | 500 (repeats 0 to 4) | new run |
| A11 k = 2 | V3 | 500 (repeats 0 to 4) | new run |
| A11 k = 0 reference | V3 | 500 | the V3 arm's repeats 0 to 4 |

**Why the references are reused:** the harness is deterministic and E2's records were made by the same code on the same seeds and candidate. Before this registration, the first 20 matches of repeat 0 were played again for V1 and for V2 with this branch's code: both are byte-for-byte identical to E2's records. Reusing them saves about 80 minutes of a shared machine. A11 uses E2's red-ball offset (`withRedTeamSpread`, unchanged): club offsets round(k x quantile) are -2 to +2 at k = 1.5 and -3 to +3 at k = 2.

### A7. What is reported (no gate, nothing marked passed)

For V3, V2 and V1, against real train and validation: every A4 measure, the follow-on available rate, first- and third-innings declared rates, first innings of 600 or more and successful chases of 350 or more with Wilson intervals, target bands with win and draw rates, the full 60-metric band count with every miss listed, and J_cap on the measurement records. For A11 (k = 0, 1.5, 2): the three team-spread true SDs against real, innings victories, draws, and the band count with every miss. Every miss is listed, on both splits.

### A8. Whether V3 is ready for the game pull request (registered test)

V3 is proposed as ready for the separate, versioned game pull request when, on its 1,000-match arm against real train:
1. at least **5 of these 7** lie inside the real train 95% interval: draws, follow-on enforced when available (Wilson), first innings declared, first innings of 600 or more (Wilson), mean target, chase win rate, innings victories; and
2. its headline band count against train is at least **31 of 60** (V1's 33 on the same seeds, less 2).

Otherwise it is not proposed, and the misses say what a V4 would need. The test is a proposal to the owner, not an owner gate.

### A9. The A11 proposal rule

A strength k (1.5 or 2) is proposed when, against real train, its between-team runs-per-wicket-scored true SD lies inside the real interval (4.55 to 7.36) and innings victories lie inside theirs (15.0% to 22.0%); if both qualify, the one whose runs-per-wicket-scored SD is nearer real 5.55; if neither, no offset is proposed. The world file changes only in a separate, owner-approved pull request.

### A10. Stop conditions and deviations

Any harness error stops the round until it is explained. No step reads the holdout, and validation is not read until the choice is committed. Each arm may run in chunks of 200 matches merged in repeat order (as E2), at most two heavy processes at once on a shared machine. Any departure from this registration is reported as a deviation, with its reason, next to the results.

**Pre-registration checks.** A smoke run of grid point g1 on 3 matches of corpus repeat 90 (not a tuning or measurement seed), to check that the driver runs; no metric of it was read. The 20-match reproduction of E2's V1 and V2 records (A6). The unit tests in `tests/unit/stage-e-red-ball-captain-v3.test.ts`.

## Part B: results

### Tuning and choice (A3 to A5)

`scripts/stage-e/e3-tune-run.sh`, run mechanically: 400 matches a grid point on the tuning seeds (corpus repeats 20 to 23), f6, V3 on both sides. Objective outputs and the choice: [`tune-e3/`](tune-e3/) ([`choice.json`](tune-e3/choice.json)). Real train only; no validation figure was computed for any grid point.

| Point | A | κ | B | J_cap (train) | Headline within ±5% of train |
| --- | ---: | ---: | ---: | ---: | ---: |
| g1 | 450 | 2.5 | 400 | 56.6 | 29 |
| g2 | 450 | 2.5 | 450 | 55.5 | 28 |
| g3 | 450 | 3.0 | 400 | 27.7 | 32 |
| **g4** | 450 | 3.0 | 450 | **25.8** | 31 |
| g5 | 500 | 2.5 | 400 | 63.0 | 29 |
| g6 | 500 | 2.5 | 450 | 60.3 | 31 |
| g7 | 500 | 3.0 | 400 | 36.3 | 31 |
| g8 | 500 | 3.0 | 450 | 33.8 | 31 |

**Chosen: g4** (first-innings declaration at 450 with 6 down or 150 overs, cap 600; third innings at 3.0 runs per remaining over or a lead of 450 with 90 overs left; follow-on at a lead of 300). `LC_E3_RESEARCH_RED5_CAPTAIN_V3` means V3 at g4 (`V3_CHOSEN_POINT`). Committed before any measurement arm ran.

- κ = 3.0 beats 2.5 at every A and B: at 2.5 sides declare too early, draws fall to 14% and the chasing side wins 52% of chases. The chosen κ lies at the edge of the grid, so a higher κ was not tried.
- On the tuning seeds g4 still misses the chase win rate (46.7% against 30.4%), first-innings declarations (14.8% against 20.3%) and the follow-on (37.7% against 47.9%); these are the largest J_cap terms.

### Deviations from Part A

- **None in the tuning, the choice or the measurement arms.** Every arm ran as registered: V3 1,000 matches and A11 k = 1.5 and k = 2 at 500 matches each, in chunks of 200 merged in repeat order, never more than two heavy processes of this round at once. V1 and V2 are E2's records, reused as registered (A6).
- **One addition:** the summary also carries E2's A11 k = 4 arm (V1 captain, 500 matches) as a reference beside the new arms, so the three strengths can be read together. It is not part of any registered test.
- **κ lies at the edge of the grid** (3.0 was the larger value). This is not a deviation, but it means the best κ may be higher; see the proposal.

### Measurement (A6 and A7)

f6, the measurement seeds, weather off. Summary: [`e3-analysis.json`](e3-analysis.json) (real values and 95% intervals, every arm's measures, gaps, misses, rare events and the A8 rows); produced by `scripts/stage-e/e3-analyse.ts`. Gaps in brackets are against real train.

| Measure | Real train (95%) | Real validation | V1 (game) | V2 (E2) | **V3 (g4)** |
| --- | --- | --- | --- | --- | --- |
| Draws, per match | 19.6% (16.7 to 22.8) | 17.1% | 22.8% | 28.7% | **22.0%** (+12.4%) |
| Follow-on available, per match | 20.9% (17.2 to 24.8) | 15.4% | 16.5% | 17.8% | 15.1% (-27.6%) |
| Follow-on enforced when available | 47.9% (Wilson 38.2 to 57.8) | 44.4% | 100% | 88.2% | **29.8%** (45 of 151) |
| First innings declared | 20.3% (16.8 to 23.9) | 17.9% | 10.8% | 7.9% | **18.3%** (-9.7%) |
| First-innings declaration, mean runs | 520 | 477 | 554 | 602 | 487 |
| Third innings declared | 35.6% (31.5 to 40.5) | 29.5% | 37.5% | 29.0% | 43.7% (+22.6%) |
| First innings of 600 or more | 2.6% (Wilson 1.5 to 4.6) | 0.9% | 0 | 7.1% | **2.6%** (26 of 1,000) |
| First innings, mean runs | 348 (338 to 362) | 324 | 306 | 312 | 298 (-14.4%) |
| Chases (fourth innings with a target), per match | 73.7% | 75.2% | 75.7% | 75.3% | 82.7% (+12.2%) |
| Fourth-innings target, mean | 303 (287 to 321) | 278 | 234 | 270 | **279** (-7.9%) |
| Chase win rate | 30.4% (24.7 to 35.8) | 42.0% | 50.1% | 40.2% | **44.0%** (+44.9%) |
| Chase draw rate | 15.9% (12.5 to 19.1) | 15.9% | 23.1% | 30.9% | 22.0% (+38.2%) |
| Innings victories, per match | 18.5% (15.0 to 22.0) | 19.7% | 19.0% | 19.3% | **13.5%** (-26.9%) |
| Targets under 150 / 150 to 249 / 250 to 349 / 350 or more, share of chases | 20.6 / 14.8 / 21.2 / 43.4% | 25.0 / 10.2 / 29.5 / 35.2% | 21.8 / 20.3 / 57.9 / 0% | 21.5 / 21.6 / 28.3 / 28.5% | 16.6 / 23.2 / 28.9 / 31.3% |
| Chase win rate, targets 250 to 349 / 350 or more | 12.5% / 2.0% | 30.8% / 6.5% | 31.3% / none | 20.7% / 11.6% | 31.8% / 20.5% |
| Successful chases of 350 or more, per match | 0.7% (Wilson 0.2 to 1.9) | 1.7% | 0 | 2.5% | 5.3% (4.1 to 6.9) |
| J_cap, train / validation | | | 234.3 / 165.2 | 93.1 / 94.3 | **35.9 / 38.0** |
| Headline metrics within ±5%, train / validation | | | 33 / 25 | 31 / 26 | **33 / 29** |
| A8 measures inside the real train interval | | | 2 of 7 | 1 of 7 | **3 of 7** |

**What V3 fixes** (against V2, real train): draws 22.0% (inside the real interval; V2 28.7%), first-innings declarations 18.3% (inside; V2 7.9%), first innings of 600 or more 2.6% (the real rate exactly; V2 7.1%), drawn chases of 350 or more 16.2% of such chases (real 13.6%; V2 34.0%), third-innings length 78.8 overs (real 79.4; V2 87.1), and the captain objective falls from 93 to 36 on train and 94 to 38 on validation. The headline band count is back to V1's 33 on train and the best yet on validation (29).

### Every miss of V3

**The A8 measures outside the real train interval (4 of 7):**
- **Follow-on enforced when available: 29.8%** (real 47.9%, 38.2 to 57.8). V2 overshot (88%); V3 undershoots. [Inference] The rule's lead of 300 was set from real leads, but under V3 the game's follow-on leads are smaller (sides declare first innings earlier, so fewer huge leads), and the game makes fewer follow-ons available (15.1% against 20.9%), so a lead threshold alone enforces too rarely. A lower threshold (about 250) would enforce more.
- **Mean target: 279** (real 303, 287 to 321; validation 278). Up from V1's 234 and V2's 270, but still short: too few targets of 350 or more (31% of chases against 43%) and too many of 150 to 349.
- **Chase win rate: 44.0%** (real train 30.4%, 24.7 to 35.8; validation 42.0%). [Inference] Mostly the model, not the captain: the game's fourth-innings wickets fall 14.5% slower than real (`inn4.wicketsPer10Overs`), so chasing sides survive and win targets real sides lose (250 to 349: 31.8% against 12.5%; 350 or more: 20.5% against 2.0%, 53 successful 350-plus chases in 1,000 matches against 0.7% real). Validation's real chase win rate (42.0%) is close to V3's, so part of the train gap is the period.
- **Innings victories: 13.5%** (real 18.5%, 15.0 to 22.0). Fewer follow-ons are enforced, so fewer innings wins; V1 and V2 were inside (19.0%, 19.3%).

**Other captain measures outside ±5% of train:** third innings declared 43.7% (+22.6%), chase draw rate 22.0% (+38.2%), chase rate 82.7% (+12.2%), follow-on available 15.1% (-27.6%), side batting first winning -33.8% and side batting second +43.6% (the chase-win miss again).

**V3, every headline metric outside ±5% of train (27 of 60):** inn1.runs.mean -14.4%; inn1.runs.p10 -25.7%; inn1.runs.p50 -13.0%; inn1.runs.p90 -17.1%; inn1.overs.mean -8.3%; inn1.runRate -6.5%; inn1.wicketsPer10Overs +9.1%; inn4.wicketsPer10Overs -14.5%; dismissal.runOut.share +20.8%; dismissal.stumped.share -98.0%; inn1.declared.rate -9.7%; inn2.allOut.rate +12.8%; inn3.declared.rate +22.6%; result.draw.rate +12.4%; result.batFirstWin.rate -33.8%; result.batSecondWin.rate +43.6%; result.inningsWin.rate -26.9%; followOn.available.rate -27.6%; chase.rate +12.2%; chase.target.mean -7.9%; chase.win.rate +44.9%; chase.draw.rate +38.2%; chase.150to249.win +7.3%; chase.250to349.win +154.4%; teams.points.trueSd -11.0%; teams.runsPerWicketScored.trueSd -45.5%; teams.runsPerWicketConceded.trueSd +32.7%.

**V3, every headline metric outside ±5% of validation (31 of 60):** inn1.runs.mean -8.1%; inn3.runs.mean +13.2%; inn1.runs.p10 -9.8%; inn1.runs.p50 -11.4%; inn1.runs.p90 -10.7%; inn3.overs.mean +12.7%; inn1.runRate -7.4%; inn3.wicketsPer10Overs -18.5%; inn4.wicketsPer10Overs -9.9%; overs21to80.wicketsPer10Overs -7.5%; overs81on.wicketsPer10Overs -8.1%; all.sixPct -17.3%; all.extras.per100Overs -6.5%; all.wides.per100Overs +6.4%; all.noBalls.per100Overs -22.9%; all.byes.per100Overs -12.0%; dismissal.runOut.share +22.2%; dismissal.stumped.share -98.3%; inn2.allOut.rate +8.4%; inn3.declared.rate +48.2%; result.draw.rate +28.7%; result.batFirstWin.rate -10.6%; result.inningsWin.rate -31.3%; match.overs.mean +7.8%; lead.inn1.absMean +9.5%; chase.rate +9.9%; chase.draw.rate +38.3%; chase.150to249.win -19.5%; teams.points.trueSd +47.3%; teams.runsPerWicketScored.trueSd -44.0%; teams.runsPerWicketConceded.trueSd +155.8%.

The first-innings runs, run outs, stumpings, fourth-innings wickets and team-spread misses are f6's (E2 lists them for V1 too); a captain cannot close them. V1's and V2's full miss lists on these seeds are in E2 and in `e3-analysis.json`.

### A11: team spread at k = 1.5 and k = 2 (V3 captain; proposal only, the world is not changed)

| Measure (true SD between teams, unless stated) | Real train (95%) | Real validation | k = 0 (V3, repeats 0 to 4) | k = 1.5 | k = 2 | E2: k = 4 (V1) |
| --- | --- | --- | --- | --- | --- | --- |
| Runs per wicket scored | 5.55 (4.55 to 7.36) | 5.40 | 2.41 | **4.87** | **5.39** | 9.96 |
| Runs per wicket conceded | 5.74 (4.46 to 8.53) | 2.98 | 7.33 | 8.18 | 8.94 | 14.60 |
| Points per match | 0.137 (0.107 to 0.175) | 0.083 | 0.115 | 0.155 | 0.187 | 0.232 |
| Innings victories, per match | 18.5% (15.0 to 22.0) | 19.7% | 11.6% | 14.0% | **17.0%** | 30.2% |
| Draws, per match | 19.6% (16.7 to 22.8) | 17.1% | 24.4% | 21.0% | 19.0% | 20.4% |
| Follow-on enforced when available | 47.9% | 44.4% | 26.7% | 32.5% | 35.9% | 100% |
| Chase win rate | 30.4% | 42.0% | 41.9% | 43.7% | 43.3% | |
| Headline within ±5%, train / validation | | | 32 / 23 | 33 / 25 | 33 / 28 | 29 / 22 |
| A8 measures inside the real train interval | | | 2 of 7 | 3 of 7 | 4 of 7 | |
| J_cap, train / validation | | | 43.9 / 50.6 | 30.2 / 28.8 | 18.7 / 16.2 | |

**A9 result: k = 2 qualifies; k = 1.5 does not** (its runs per wicket scored, 4.87, is inside the real interval but innings victories, 14.0%, are not). At k = 2 runs per wicket scored (5.39 against 5.55) and innings victories (17.0%) are inside their real intervals and draws fall to 19.0%. **Misses at k = 2:** points per match 0.187 (above the real interval's 0.175) and runs per wicket conceded 8.94 (above 8.53; it was already 7.33 with no offset, so this spread comes from the game, not the offset). Every headline miss at each strength:

**k = 1.5, outside ±5% of train (27):** inn1.runs.mean -14.6%; inn1.runs.p10 -29.6%; inn1.runs.p50 -11.2%; inn1.runs.p90 -17.1%; inn1.overs.mean -8.2%; inn1.runRate -6.8%; inn1.wicketsPer10Overs +8.7%; inn4.wicketsPer10Overs -13.4%; all.noBalls.per100Overs +5.3%; dismissal.runOut.share +19.0%; dismissal.stumped.share -97.2%; inn2.allOut.rate +12.8%; inn3.declared.rate +20.0%; result.draw.rate +7.3%; result.batFirstWin.rate -30.7%; result.batSecondWin.rate +42.1%; result.inningsWin.rate -24.2%; followOn.available.rate -26.2%; chase.rate +11.8%; chase.target.mean -8.2%; chase.win.rate +43.8%; chase.draw.rate +32.6%; chase.150to249.win +19.1%; chase.250to349.win +130.4%; teams.points.trueSd +12.8%; teams.runsPerWicketScored.trueSd -12.2%; teams.runsPerWicketConceded.trueSd +42.5%.

**k = 1.5, outside ±5% of validation (35):** inn1.runs.mean -8.3%; inn3.runs.mean +14.9%; inn1.runs.p10 -14.4%; inn1.runs.p50 -9.5%; inn1.runs.p90 -10.7%; inn2.overs.mean +6.7%; inn3.overs.mean +13.6%; inn1.runRate -7.6%; inn3.wicketsPer10Overs -18.5%; inn4.wicketsPer10Overs -8.8%; overs21to80.wicketsPer10Overs -8.1%; overs81on.wicketsPer10Overs -8.0%; all.sixPct -17.5%; all.extras.per100Overs -6.1%; all.wides.per100Overs +6.5%; all.noBalls.per100Overs -21.9%; all.byes.per100Overs -11.3%; dismissal.bowled.share -5.3%; dismissal.runOut.share +20.4%; dismissal.stumped.share -97.5%; inn1.declared.rate +10.3%; inn2.allOut.rate +8.4%; inn3.declared.rate +45.0%; result.draw.rate +22.9%; result.batFirstWin.rate -6.4%; result.inningsWin.rate -28.8%; match.overs.mean +8.3%; lead.inn1.absMean +15.0%; chase.rate +9.6%; chase.draw.rate +32.7%; chase.150to249.win -10.7%; chase.250to349.win -6.4%; teams.points.trueSd +86.8%; teams.runsPerWicketScored.trueSd -9.8%; teams.runsPerWicketConceded.trueSd +174.6%.

**k = 2, outside ±5% of train (27):** inn1.runs.mean -14.2%; inn1.runs.p10 -30.1%; inn1.runs.p50 -10.7%; inn1.runs.p90 -16.8%; inn1.overs.mean -8.5%; inn1.runRate -6.1%; inn1.wicketsPer10Overs +8.8%; inn4.wicketsPer10Overs -12.5%; all.noBalls.per100Overs +5.2%; dismissal.runOut.share +19.0%; dismissal.stumped.share -98.6%; inn1.declared.rate -6.2%; inn2.allOut.rate +12.8%; inn3.declared.rate +14.2%; result.batFirstWin.rate -27.8%; result.batSecondWin.rate +44.0%; result.inningsWin.rate -8.0%; lead.inn1.absMean +6.1%; followOn.available.rate -25.3%; chase.rate +7.7%; chase.target.mean -7.6%; chase.win.rate +42.6%; chase.draw.rate +21.8%; chase.150to249.win +20.6%; chase.250to349.win +116.2%; teams.points.trueSd +36.5%; teams.runsPerWicketConceded.trueSd +55.7%.

**k = 2, outside ±5% of validation (32):** inn1.runs.mean -7.8%; inn3.runs.mean +10.8%; inn1.runs.p10 -15.0%; inn1.runs.p50 -9.1%; inn1.runs.p90 -10.3%; inn2.overs.mean +6.1%; inn3.overs.mean +13.2%; inn1.runRate -7.0%; inn3.wicketsPer10Overs -17.4%; inn4.wicketsPer10Overs -7.8%; overs21to80.wicketsPer10Overs -8.4%; overs81on.wicketsPer10Overs -6.1%; all.sixPct -16.8%; all.extras.per100Overs -5.9%; all.wides.per100Overs +6.2%; all.noBalls.per100Overs -21.9%; all.byes.per100Overs -10.8%; dismissal.runOut.share +20.4%; dismissal.stumped.share -98.8%; inn1.declared.rate +5.9%; inn2.allOut.rate +8.4%; inn3.declared.rate +38.0%; result.draw.rate +11.2%; result.inningsWin.rate -13.5%; match.overs.mean +7.2%; lead.inn1.absMean +20.2%; chase.rate +5.6%; chase.draw.rate +21.9%; chase.150to249.win -9.6%; chase.250to349.win -12.2%; teams.points.trueSd +125.9%; teams.runsPerWicketConceded.trueSd +200.2%.

The k = 0 reference (V3's first 500 matches) misses 28 on train and 37 on validation; they are in `e3-analysis.json`. Note that the k = 0 half of V3 draws 24.4% against 22.0% for all 1,000: 500-match arms carry about ±3.6 points (95%) of sampling noise on draws, so the A11 differences in draws and innings victories are of the size of that noise.

### A8: is V3 ready for the game pull request?

**No, by the registered test.** Condition 2 holds (33 of 60 within ±5% of train, at least 31), but only **3 of 7** A8 measures lie inside the real train interval (draws, first-innings declarations, 600-plus first innings), against the 5 required. The four outside are the follow-on (29.8%, too rarely enforced), the mean target (279), the chase win rate (44.0%) and innings victories (13.5%).

## 5. Proposed owner decisions

1. **Captain V3: not yet ready for the game pull request (registered test: 3 of 7, needs 5).** V3 is much closer to real than V2 and V1 on this candidate (captain objective 36 against 93 and 234; draws, first-innings declarations and 600-plus innings now inside the real intervals; best validation band count, 29 of 60), but it undershoots the follow-on (30% against 48%) and innings victories. Options:
   - **(a) A short V4 round** (proposed): the same form with the follow-on lead lowered (grid 225 and 250) and κ extended above the grid's edge (3.0 and 3.5), registered and measured as here (about 3 hours of machine time). The chase win rate is mostly the model's slow fourth-innings wickets and would stay high whatever the captain does.
   - (b) Take V3 to the game pull request now, accepting the four misses (all smaller than V1's on the same seeds except innings victories and the follow-on undershoot).
   - (c) Keep the current captain.
2. **A11 team spread: k = 2 qualifies by the registered rule** (runs per wicket scored 5.39 against 5.55 real, innings victories 17.0%), with points per match (0.187) and runs per wicket conceded (8.94) above the real intervals. If the owner wants red-ball team spread, k = 2 is the strength to carry into a separate, owner-approved pull request; how it would enter the game (the world's ratings or a red-ball-only offset) is a design question for that pull request. k = 1.5 does not qualify (innings victories 14.0%).
3. **Weather:** unchanged (off by default, owner decision 9); no weather arm was run.
4. **f6 (`calibrated-red-ball-02`) release** remains the open E2 decision; this round does not change f6 or read the holdout.

## 6. Checks

Run on `3f3db2a` (the last commit with code or data; the next commit adds only this section). Branch based on `main` at `a381ff9`, Linux container, Node 22.

| Check | Command | Result |
| --- | --- | --- |
| Build | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | PASS (exit 0) |
| Type check | `NODE_OPTIONS=--max-old-space-size=4096 npm run typecheck` | PASS (exit 0) |
| Lint | `npm run lint` | PASS (exit 0) |
| Research unit tests | `npx vitest run --maxWorkers=2 tests/unit/stage-e-*.test.ts tests/unit/stage-d-*.test.ts` | PASS (10 files, 58 tests, exit 0), including the V3 rules, its grid, objective and choice rule, the V2 step identity, and E1's whole-match harness identity test |
| Vectors | `npm run vectors:check` | PASS (24 random-address and 8 state-hash vectors) |
| Scope | `git diff --name-only origin/main...HEAD` | PASS: only `docs/pavilion/stage-e/` (this page, `e3-analysis.json`, `tune-e3/`), `scripts/stage-e/` and `tests/unit/stage-e-red-ball-captain-v3.test.ts` |
| Holdout | every real-data reader (`e1-analyse.ts`, `e3-tune.ts`, `e3-analyse.ts`) refuses the holdout; `e3-tune.ts` also refuses validation | PASS: the holdout was not read; validation was first read after the choice was pushed (`6d01079`) |
| Reproduction of E2's references | 20 matches of repeat 0, V1 and V2, compared with E2's records | PASS: byte-for-byte identical |

NOT RUN: the browser suites and `verify:09:core` (no game file changed); hosted CI runs `pr-gate` on the pull request.
