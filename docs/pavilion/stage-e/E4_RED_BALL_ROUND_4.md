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

To follow, after the choice is committed.
