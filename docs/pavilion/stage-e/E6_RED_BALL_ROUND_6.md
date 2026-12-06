# Stage E slice E6: the sixth registered red-ball round, captain V5 on f7 (research only)

**Status: research only.** Nothing here changes the game. The game's captain (`LC_RED5_TACTICAL_CAPTAIN_V1`), `tacticalRed5Step`, the red-ball engine (`LC_RED5_01`), the generator, the probability packs, the model registry, every contract and schema, every persisted format, the world file and every default stay unchanged. The research captain V5 lives in `scripts/stage-e/` only and no game path can reach it. The model f7 is research data under `docs/pavilion/stage-e/fit-e5/`, unchanged and never registered. The Test holdout (2024-01-01 onward, 118 matches) is not read.

**Authority.** After reading E5's results ([E5_RED_BALL_ROUND_5.md](E5_RED_BALL_ROUND_5.md), section 5, proposal 1a), the owner answered "1 please" on 6 December 2026: run a registered V5 captain tuning round on f7, with a fallback registered in advance (A9). This rests on the owner's decisions of 4 December 2026 ([OWNER_DECISIONS_2026-12-04.md](../../decisions/OWNER_DECISIONS_2026-12-04.md)): research first, a separate versioned game pull request for any game change, weather off by default, the world unchanged.

**Base.** Branch `stage-e/red-ball-round-6` from `main` at `0d7fbf2` (E5 merged as #263), 6 December 2026.

**Names.** The research captain rule is `LC_E6_RESEARCH_RED5_CAPTAIN_V5` (V5). V4 is E4's `LC_E4_RESEARCH_RED5_CAPTAIN_V4` at its chosen point p5; V3 is E3's captain at g4; V1 is the game's current captain. The model in every arm is E5's chosen candidate f7, the research name `calibrated-red-ball-03` ([`fit-e5/g1-pack.json`](fit-e5/g1-pack.json), components SHA-256 `7bff87804e0a4e30f981f3abc49ee5ed08f173a45b7e016bb1ae2f930bc5fc3f`), **fixed: not refitted in this round**.

## Part A: registration (committed and pushed before any V5 candidate is run)

### A1. What stays fixed

E1's to E5's harness (`scripts/stage-e/e1-red-game.ts`, which gains only the `captain-v5:<point>` driver and exports its existing `researchAdvance` for a unit test), corpus, metrics (`red-ball-metrics.ts`), splits ([`e1-splits.json`](e1-splits.json)), the real train and validation record files (E2's extraction, unchanged, kept outside the repository), the 60 headline metrics, the ±5% tolerance, the match bootstrap (200 replicates, seed 20261204), the Wilson intervals for rare events, E3's seven readiness measures, E3's 13-term captain objective J_cap and its scales (E3 A4, `V3_OBJECTIVE_TERMS`, unchanged), and the model f7. Weather is off in every arm. There is no weather arm and no A11 arm.

### A2. The V5 rule (`scripts/stage-e/e6-captain.ts`) and why each knob is in or out

V5 is V4 at p5 with captain constants changed and nothing else. It uses V3's own rule functions (`v3ShouldDeclare`, `v3EnforceFollowOn`) through V3's step (`researchCaptainStep`), so the form is V4's; a unit test plays a whole match on f7 and shows that V5 given V4's constants gives V4's command at every state.

| Decision | V4 (E4, p5) | V5 (this round) |
| --- | --- | --- |
| First-innings declaration (fewer than 10 down) | at 600 or more; or at 450 or more with 6 or more down or after 150 overs | at 600 or more; or at **A** or more with 6 or more down or after **120** overs |
| Third-innings declaration (side ahead, fewer than 10 down; R = overs left in the match, V1's estimate) | never with R < 60; declare when lead >= 3.5 x R, or when R >= 90 and lead >= 450 | never with R < 60; declare when lead >= **κ** x R, or when R >= 90 and lead >= 450 |
| Second and fourth innings | never | never |
| Follow-on (lead of 200 or more) | enforce when the lead is 250 or more | enforce when the lead is **L** or more |

**Tuned (the grid, A3):** A (first-innings declaration score), L (follow-on lead) and κ (third-innings runs per remaining over). **Changed but fixed at registration:** the first-innings overs trigger O, 150 to 120. **Unchanged from V4:** the 600 cap, 6 wickets, the third-innings 60- and 90-over limits and the big lead of 450.

E5's misses of V4 on f7 (repeats 60 to 69, against real train): draws 28.3% (real 19.6%, 16.7 to 22.8), follow-on enforced 69.6% (47.9%, Wilson 38.2 to 57.8), first innings declared 33.5% (20.3%, 16.8 to 23.9), first innings of 600 or more 6.6% (2.6%, Wilson 1.5 to 4.6), mean target 283 (303, 287 to 321). Chase win (31.3%) and innings victories (16.7%) were inside.

**In: A, the first-innings declaration score (450 to 525 or 550).** On f7 first innings run long: in V1's records (which do not declare below 480) 33.8% of first innings reach 450, 24.5% reach 500 and 18.3% reach 550, against 26.0%, 16.1% and 10.1% in the real train split. V4 declares almost every first innings that reaches 450 (99%), so it declares 33.5% against 20.3%. Real declarations come at a median 527 runs with 7 down (train: 10th to 90th percentile 428 to 599 runs, median 146.5 overs). If V5 declares nearly every innings that reaches A, the declared rate is about the share that reaches A: near 21% at 525 and near 18% at 550, both inside the real interval. 525 is the real median declaration score; 550 is the level at which f7's reach rate matches the real declared rate. 500 is left out because about 25% of f7's first innings reach it (above the interval's 23.9%).

**Changed and fixed: O, the overs trigger (150 to 120), aimed at first innings of 600 or more.** Under V4 every first innings of 600 or more on f7 (66 of 1,000) is a declaration at the 600 cap with 2 to 5 down after 87 to 147 overs; real 600-plus first innings come with 4 to 10 down after 126 to 167 overs. Raising A cannot change these (they never had 6 down at A), and the cap cannot fix them: any cap below 600 makes a first innings of 600 or more impossible (the declaration comes within a few runs of the cap), so the rate would be 0, outside the real interval; a cap above 600 adds to them. An overs trigger can: with O, a side at A or more after O overs declares, so only innings that reach 600 inside O overs remain. In E5's V4-on-f7 records the share that reached 600 inside O overs is 1.6% at 110, 2.6% at 115, 3.4% at 120, 4.4% at 125 and 5.1% at 130 (E5's fitting records on repeats 50 to 53: 1.0, 1.75, 2.5, 3.5 and 4.0%). 120 lies near the middle of the real interval (1.5 to 4.6%) on both record sets, so O is fixed at 120 rather than tuned; it hardly moves any other measure (an innings at A or more with 5 or fewer down at 120 overs would almost always have declared later at 6 down or at 600 anyway).

**In: L, the follow-on lead (250 to 275 or 300).** On f7 a lead of 250 (V4) enforced 69.6% and a lead of 300 (V3) 38.4%, against 47.9%; 275 lies between. Longer first innings under a higher A make larger leads, which raises enforcement at any L, so 300 stays in the grid. Innings victories (real 18.5%, 15.0 to 22.0) fall as L rises (V4 16.7%, V3 13.1%): this is why L and A are tuned together.

**In: κ (3.5 to 2.5 or 3.0), aimed at draws.** κ 3.5 sets long targets late; on f7 V4 drew 28.3% and drew 28.9% of chases (real 15.9%). V3 on f7 (κ 3.0) drew 24.2% with the chase win rate inside (31.2%) and the mean target inside (293). E4 on f6 showed that lowering κ by 0.5 cuts draws by about 6 points and raises the chase win rate by about 7 (p5 against p4). So 3.0 (V3's value) and 2.5 (aimed at draws, at a risk to the chase win rate and the mean target) are tried. 3.5 is left out (E5 showed it overshoots draws on f7).

**Out:**
- **The 600 cap**: below 600 makes 600-plus innings impossible; above 600 adds to them (see O).
- **6 wickets**: the 600-plus innings have 2 to 5 down, so a wicket threshold cannot reach them short of 2; lowering it to 5 would add declarations, which are already too many.
- **The third-innings big lead (450) and the 60- and 90-over limits**: third-innings declarations are inside the real interval on f7 (V4 39.7%, real 31.5 to 40.5) and nothing in E5 points at them; κ is the lever for the time a target leaves.
- **Model terms**: f7 is fixed (owner's answer). The late-innings wicket miss (`overs81on.wicketsPer10Overs` -10.8% on f7) is a model term, not a captain constant; it is the subject of the registered fallback (A9).

### A3. The tuning grid (`V5_GRID`) and the tuning seeds

Eight grid points, a full 2 x 2 x 2 design, every other constant as A2 (O = 120):

| Point | A (first innings) | L (follow-on lead) | κ (third innings) |
| --- | ---: | ---: | ---: |
| q1 | 525 | 275 | 2.5 |
| q2 | 525 | 275 | 3.0 |
| q3 | 525 | 300 | 2.5 |
| q4 | 525 | 300 | 3.0 |
| q5 | 550 | 275 | 2.5 |
| q6 | 550 | 275 | 3.0 |
| q7 | 550 | 300 | 2.5 |
| q8 | 550 | 300 | 3.0 |

Each point plays **400 matches** on the **tuning seeds, corpus repeats 70 to 73**, f7, V5 at that point on both sides, run mechanically by `scripts/stage-e/e6-tune-run.sh` in two resumable parts of 200 matches (one part, two processes, at a time). 3,200 matches in all (E4: 2,800; E5: 800), about 2.5 hours. There is no reference arm on the tuning seeds: V4 is measured on the measurement seeds (A6).

### A4. The tuning objective (train only)

E3's J_cap, unchanged: J_cap = sum of ((game - real train) / scale)^2 over 13 terms (draws, follow-on enforced when available, first and third innings declared, first innings of 600 or more, mean target, chase win and draw rates, innings victories, and the four target-band shares), each scale the half-width of the real train split's 95% interval (E3 A4 lists them). J_cap is kept, rather than a count of readiness measures, because it scores distance from the real value continuously and is less sensitive to the sampling noise of a 400-match point near an interval's edge. `scripts/stage-e/e6-tune.ts` reads the real **train** file only: it refuses any argument naming validation or the holdout, checks the file against the holdout ids, and refuses any game file that is not f7 on repeats 70 to 73.

### A5. The choice

**Among q1 to q8, the point with the smallest J_cap** on the tuning seeds is V5 (ties: the earlier point). The choice is committed and pushed (`V5_CHOSEN_POINT` in `e6-captain.ts` and [`tune-e6/choice.json`](tune-e6/choice.json)) before any measurement arm runs and before any validation figure for E6 is computed. `e6-measure-run.sh` and `e6-analyse.ts` refuse to run while `V5_CHOSEN_POINT` is null.

### A6. Fresh seeds, and measurement after the choice

Earlier rounds played game records on corpus repeats 0 to 9, 20 to 23, 30 to 33, 40 to 49, 50 to 53, 60 to 69, 90, 95 and 96 (`E6_EARLIER_ROUND_REPEATS`). E6 uses none of them: **tuning on repeats 70 to 73, measurement on repeats 80 to 89, smoke on repeat 97**. A unit test checks the lists; `e6-tune.ts` refuses a file with any repeat outside 70 to 73 and `e6-analyse.ts` one with any repeat outside 80 to 89. Every arm is run on the measurement seeds; nothing is reused from E5.

All on f7, the measurement seeds (repeats 80 to 89), weather off, 1,000 matches each, run by `scripts/stage-e/e6-measure-run.sh` in resumable parts of 200 matches:

| Arm | Captain |
| --- | --- |
| `V5` | V5 at the chosen point |
| `V4` | V4 at p5 |
| `V1` (current captain; sets the band floor) | V1 (`tacticalRed5Step`, BALANCED) |

V3 (optional) is **not run**, to keep the measurement within about 2.5 hours and two heavy processes.

### A7. What is reported

For every arm, against real train and (after the choice is pushed) real validation: every readiness measure, every E3 captain measure, rare events with Wilson intervals, target bands with win and draw rates, the full 60-metric band count with every miss on both splits, J_cap, the chase draw rate and the late-innings wickets (`overs81on.wicketsPer10Overs`, and `inn4.wicketsPer10Overs`).

### A8. The readiness test (E3's, E4's and E5's, not loosened)

V5 is proposed as ready for a separate, versioned game pull request when, on its 1,000-match arm against real train:
1. at least **5 of these 7** lie inside the real train 95% interval: draws, follow-on enforced when available (Wilson), first innings declared, first innings of 600 or more (Wilson), mean target, chase win rate, innings victories (each judged exactly as in E3 to E5); and
2. its headline band count within ±5% of train is at least **max(31, V1's count on the same seeds and model, less 2)**.

`readinessVerdict` in `e4-captain.ts` (unchanged) computes it through `verdicts` in `e4-analyse.ts`, called by `e6-analyse.ts`. The test is a proposal to the owner, not an owner gate. A ready verdict would also need f7 itself to be released, which is a separate owner decision (f6's release is still open).

### A9. Registered fallback

If V5 fails the readiness test **and draws lie outside the real train interval**, the next proposed round is **a model step on late-innings wickets** (overs 81 on, and the fourth innings), aimed at draws, **not another captain-only round**. If V5 fails for other reasons, the round reports and proposes, and the owner decides.

### A10. Stop conditions and deviations

Any harness error stops the round until it is explained. No step reads the holdout, and validation is not read until the choice is committed and pushed. Arms run in resumable chunks of 200 matches merged in repeat order, at most two heavy processes of this round at once. Any departure from this registration is reported as a deviation, with its reason, next to the results.

**Disclosure.** The knobs and levels (A2, A3) were chosen from E5's published findings and from E5's game records on repeats 50 to 53 and 60 to 69 (f7 with V4, V3 and V1: first-innings totals, wickets, overs and how each innings ended), and from the real **train** split (first-innings totals reached and declaration scores). The E5 document, which this round's author read, also prints E5's validation figures; no real validation or holdout record file was read for this registration. Because E6's seeds are fresh, the levels have not seen any E6 game record. Before this registration was pushed, the unit tests in `tests/unit/stage-e-red-ball-round6.test.ts` were run: they play two matches on a test seed outside the corpus, and no metric of them was read. A smoke run of q1 on 3 matches of corpus repeat 97 (no metric read) runs after this registration is pushed.

## Part B: results

### Tuning and choice (A3 to A5)

`scripts/stage-e/e6-tune-run.sh`, run mechanically: 400 matches a point on the fresh tuning seeds (corpus repeats 70 to 73), f7, V5 at the point on both sides. Output: [`tune-e6/choice.json`](tune-e6/choice.json). Real train only; no validation figure was computed for any point.

| Point | A | L | κ | J_cap (train) | Headline within ±5% of train | Draws | Follow-on enforced | First innings declared | 600 or more | Mean target | Chase win | Innings victories | Chase draw |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| q1 | 525 | 275 | 2.5 | 49.2 | 40 | 14.5% | 57.7% | 20.5% | 5.0% | 255 | 42.9% | 18.0% | 13.2% |
| q2 | 525 | 275 | 3.0 | 24.6 | 41 | 21.5% | 57.7% | 20.5% | 5.0% | 271 | 36.0% | 18.0% | 21.9% |
| q3 | 525 | 300 | 2.5 | 43.1 | 38 | 13.8% | 43.3% | 20.5% | 5.0% | 265 | 40.6% | 16.3% | 12.2% |
| **q4** | 525 | 300 | 3.0 | **18.3** | 37 | 21.0% | 43.3% | 20.5% | 5.0% | 281 | 34.1% | 16.3% | 21.1% |
| q5 | 550 | 275 | 2.5 | 59.2 | 38 | 13.8% | 64.2% | 19.3% | 5.0% | 252 | 45.2% | 19.3% | 11.8% |
| q6 | 550 | 275 | 3.0 | 32.1 | 39 | 22.3% | 64.2% | 19.3% | 5.0% | 268 | 36.1% | 19.3% | 22.8% |
| q7 | 550 | 300 | 2.5 | 48.2 | 37 | 13.3% | 47.4% | 19.3% | 5.0% | 264 | 42.0% | 17.3% | 11.2% |
| q8 | 550 | 300 | 3.0 | 21.4 | 34 | 22.0% | 47.4% | 19.3% | 5.0% | 280 | 33.8% | 17.3% | 22.1% |

Real train: draws 19.6% (16.7 to 22.8), follow-on enforced 47.9% (Wilson 38.2 to 57.8), first innings declared 20.3% (16.8 to 23.9), first innings of 600 or more 2.6% (Wilson 1.5 to 4.6), mean target 303 (287 to 321), chase win 30.4% (24.7 to 35.8), innings victories 18.5% (15.0 to 22.0), chase draw 15.9%.

**Chosen: q4** (A 525, L 300, κ 3.0, O 120; every other constant as V4 at p5). `LC_E6_RESEARCH_RED5_CAPTAIN_V5` means V5 at q4 (`V5_CHOSEN_POINT`). Committed and pushed before any measurement arm ran and before any validation figure for E6 was computed.

- κ 3.0 beats 2.5 at every A and L: at 2.5 draws fall below the real interval (13 to 15%) but the chase win rate rises to 41 to 45% and the mean target falls to about 255 to 265.
- L 300 beats 275 on the follow-on (43 to 47% against 58 to 64%), at a small cost in innings victories.
- A 525 and 550 differ little (first innings declared 20.5% and 19.3%, both near real 20.3%).
- **First innings of 600 or more did not fall as A2 estimated:** 5.0% at every point (20 of 400 a point, the same first innings at every point, since the first-innings rule does not depend on L or κ, and 525 and 550 give the same 600-plus innings), against the 3.4% estimated from E5's records at O = 120 and the real interval's 4.6%. O was fixed at registration and is not retuned here.
- On the tuning seeds q4 has 5 of the 7 readiness measures inside the real train intervals (draws, follow-on, first innings declared, chase win, innings victories); 600-plus innings and the mean target (281) lie outside. This is information only: the registered test is judged on the measurement arm.

### Deviations from Part A

- **None in the tuning, the choice or the arms' content.** Every point and arm ran as registered, on the registered fresh seeds, in parts of 200 matches merged in repeat order, never more than two heavy processes of this round at once. The registration (`6c4c2c1`) was pushed and draft pull request #264 opened before any candidate ran; the choice (`8586c59`) was pushed before any measurement arm ran, and the real validation file was first copied into the round's data folder and read after that push.
- **One operational restart in the tuning.** The background job running the grid reached the session's two-hour limit during the second part of q8 (q1 to q7 and q8's first part saved). The unfinished part (repeats 72 and 73, no records written) was removed and the script was run again; it resumed from the saved parts. The harness is deterministic, so the replay gives the same records. The measurement arms ran in one job with no restart.
- **A2's estimate for 600-plus first innings was off on the tuning seeds** (5.0% at every point against an estimated 3.4%); on the measurement seeds the rate is 2.4%, near the estimate. This is not a deviation (O was fixed at registration and not changed), but it shows the sampling noise of a 400-match point on a rare event (20 of 400; Wilson 3.3 to 7.6%).
- **V3 (optional) not run**, as registered in A6.

### Measurement (A6 and A7)

All arms on f7, the fresh measurement seeds (repeats 80 to 89), 1,000 matches each, weather off. Summary: [`e6-analysis.json`](e6-analysis.json), produced by `scripts/stage-e/e6-analyse.ts` (real values and 95% intervals, every arm's measures, gaps, misses, rare events, readiness rows and verdicts). Gaps in brackets are against real train; bold marks a readiness measure inside the real train interval.

| Measure | Real train (95%) | Real validation | **V5 (q4)** | V4 (p5) | V1 (current) |
| --- | --- | --- | --- | --- | --- |
| Draws, per match | 19.6% (16.7 to 22.8) | 17.1% | 23.7% (+21.1%) | 28.7% | 25.8% |
| Follow-on enforced when available | 47.9% (Wilson 38.2 to 57.8) | 44.4% | **45.7%** (107 of 234) | 70.2% | 100% |
| First innings declared | 20.3% (16.8 to 23.9) | 17.9% | **21.1%** | 30.7% | **20.0%** |
| First innings of 600 or more | 2.6% (Wilson 1.5 to 4.6) | 0.9% | **2.4%** (24 of 1,000) | 5.3% | 0 |
| Fourth-innings target, mean | 303 (287 to 321) | 278 | 282 (-7.0%) | 279 | 230 |
| Chase win rate | 30.4% (24.7 to 35.8) | 42.0% | 36.1% (+18.7%) | **32.9%** | 43.0% |
| Innings victories, per match | 18.5% (15.0 to 22.0) | 19.7% | 12.5% (-32.4%) | **15.0%** | **17.5%** |
| **Readiness measures inside the real train interval** | | | **3 of 7** | 2 of 7 | 2 of 7 |
| Chase draw rate | 15.9% (12.5 to 19.1) | 15.9% | 22.0% | 28.8% | 25.8% |
| Third innings declared | 35.6% (31.5 to 40.5) | 29.5% | 49.0% | 37.8% | 37.9% |
| Follow-on available / enforced, per match | 20.9% / 10.2% | 15.4% / 6.8% | 23.4% / 10.7% | 21.8% / 15.3% | 24.1% / 24.1% |
| First-innings declaration, mean runs | 520 | 477 | 542 | 494 | 555 |
| Successful chases of 350 or more, per match | 0.7% (Wilson 0.2 to 1.9) | 1.7% | 3.8% (2.8 to 5.2) | 2.2% | 0 |
| Late-innings wickets per 10 overs (overs 81 on) | 1.156 (1.115 to 1.199) | 1.218 | 1.069 (-7.5%) | 1.075 | 1.070 |
| Fourth-innings wickets per 10 overs | 1.149 (1.107 to 1.205) | 1.090 | 1.103 (-4.0%) | 1.144 | 1.127 |
| J_cap, train / validation | | | 30.6 / 44.6 | 51.2 / 75.0 | 222.7 / 164.2 |
| Headline metrics within ±5%, train / validation | | | **39** / 21 | 35 / 20 | 39 / 25 |

**What V5 fixes against V4** (same seeds and model): the three first-innings and follow-on measures it was built for are now inside the real intervals (first innings declared 21.1% against 30.7%, 600-plus first innings 2.4% against 5.3%, follow-on enforced 45.7% against 70.2%); draws fall from 28.7% to 23.7% and chases drawn from 28.8% to 22.0%, the lowest of any red-ball captain on f7 so far but still above real; the captain objective falls from 51.2 to 30.6 on train (75.0 to 44.6 on validation); and the headline count rises from 35 to 39 of 60 against train.

**What it costs:** κ 3.0 declares the third innings more often (49.0% against 37.8%; real 35.6%) and sets the chasing side more gettable targets, so the chase win rate rises to 36.1%, just above the real interval's 35.8%, and successful 350-plus chases rise to 3.8% a match. Innings victories fall to 12.5%: follow-ons are now enforced about as often as in real Tests (10.7% of matches against 10.2%), yet fewer of them end in an innings win.

### Every miss of V5

**The readiness measures outside the real train interval (4 of 7):**
- **Draws: 23.7%** (real 19.6%, 16.7 to 22.8; validation 17.1%). [Inference] With the captain's first-innings, follow-on and third-innings levers now near real, the draw excess sits in the last innings of the match: chases are drawn 22.0% of the time against 15.9%, and late-innings wickets (overs 81 on) fall 7.5% slower than real on every arm (V4 -7.0%, V1 -7.4%). A captain cannot change how fast wickets fall.
- **Mean target: 282** (real 303, 287 to 321; validation 278). Targets of 350 or more are 33.5% of chases against 43.4%; targets of 150 to 349 are too many.
- **Chase win rate: 36.1%** (real 30.4%, 24.7 to 35.8; validation 42.0%). Just outside; the lower κ trades draws for chase wins, as E3 and E4 found.
- **Innings victories: 12.5%** (real 18.5%, 15.0 to 22.0). [Inference] With the follow-on at its real rate, the side following on survives its second innings too often: the same slow late-innings wickets.

**Every headline metric outside ±5% of train (21):** inn2.runRate -5.3%; overs1to20.wicketsPer10Overs +6.8%; overs81on.wicketsPer10Overs -7.5%; all.byes.per100Overs -5.5%; dismissal.runOut.share +19.7%; dismissal.stumped.share -98.8%; inn2.allOut.rate +12.8%; inn3.declared.rate +37.6%; result.draw.rate +21.1%; result.batFirstWin.rate -9.4%; result.inningsWin.rate -32.4%; followOn.available.rate +12.1%; chase.rate +11.0%; chase.target.mean -7.0%; chase.win.rate +18.7%; chase.draw.rate +38.1%; chase.150to249.win -6.0%; chase.250to349.win +85.9%; teams.points.trueSd -14.1%; teams.runsPerWicketScored.trueSd -52.9%; teams.runsPerWicketConceded.trueSd +29.7%.

**Every headline metric outside ±5% of validation (39):** inn1.runs.mean +9.8%; inn3.runs.mean +7.4%; inn1.runs.p10 +17.5%; inn1.runs.p50 +6.3%; inn1.overs.mean +9.6%; inn2.overs.mean +5.2%; inn3.overs.mean +8.0%; inn1.wicketsPer10Overs -11.1%; inn3.wicketsPer10Overs -17.9%; overs21to80.wicketsPer10Overs -10.1%; overs81on.wicketsPer10Overs -12.2%; all.runsPerWicket +6.9%; all.sixPct -17.1%; all.extras.per100Overs -7.7%; all.wides.per100Overs +5.0%; all.noBalls.per100Overs -24.6%; all.byes.per100Overs -13.6%; dismissal.bowled.share -5.7%; dismissal.runOut.share +21.1%; dismissal.stumped.share -98.9%; inn1.declared.rate +17.6%; inn2.allOut.rate +8.4%; inn3.declared.rate +66.3%; result.draw.rate +38.6%; result.batFirstWin.rate +22.3%; result.batSecondWin.rate -31.1%; result.inningsWin.rate -36.4%; match.overs.mean +9.0%; lead.inn1.absMean +14.6%; followOn.available.rate +52.1%; chase.rate +8.8%; chase.win.rate -14.2%; chase.draw.rate +38.3%; chase.under150.win -5.3%; chase.150to249.win -29.5%; chase.250to349.win -24.5%; teams.points.trueSd +42.3%; teams.runsPerWicketScored.trueSd -51.6%; teams.runsPerWicketConceded.trueSd +150.0%.

**References, every headline miss against train:** V4 (25): inn1.runs.sd -5.3%; inn1.runs.p90 -9.2%; inn2.runRate -5.7%; overs1to20.wicketsPer10Overs +8.1%; overs81on.wicketsPer10Overs -7.0%; all.byes.per100Overs -5.7%; dismissal.runOut.share +18.6%; dismissal.stumped.share -98.8%; inn1.allOut.rate -13.1%; inn1.declared.rate +51.5%; inn2.allOut.rate +12.8%; inn3.declared.rate +6.2%; result.draw.rate +46.7%; result.batFirstWin.rate -12.1%; result.batSecondWin.rate -10.2%; result.inningsWin.rate -18.8%; chase.rate +7.3%; chase.target.mean -8.1%; chase.win.rate +8.2%; chase.draw.rate +81.0%; chase.150to249.win -15.0%; chase.250to349.win +44.1%; teams.points.trueSd -15.3%; teams.runsPerWicketScored.trueSd -49.0%; teams.runsPerWicketConceded.trueSd +33.7%. V1 (21): inn2.runRate -5.2%; inn3.wicketsPer10Overs -5.1%; overs1to20.wicketsPer10Overs +5.9%; overs81on.wicketsPer10Overs -7.4%; all.byes.per100Overs -6.0%; dismissal.runOut.share +19.8%; dismissal.stumped.share -99.1%; inn2.allOut.rate +12.8%; inn3.declared.rate +6.5%; result.draw.rate +31.9%; result.batFirstWin.rate -11.7%; result.inningsWin.rate -5.3%; followOn.available.rate +15.5%; chase.target.mean -24.2%; chase.win.rate +41.5%; chase.draw.rate +61.9%; chase.150to249.win -9.9%; chase.250to349.win +76.8%; teams.points.trueSd -13.0%; teams.runsPerWicketScored.trueSd -53.5%; teams.runsPerWicketConceded.trueSd +30.2%. Their validation misses (V4 40, V1 35) are listed in `e6-analysis.json`.

Run outs (+19%), stumpings (-99%), the team spread and late-innings wickets are misses of every arm; no captain constant reaches them.

### A8: is V5 ready for the game pull request?

**No, by the registered test.** Condition 2 holds: 39 of 60 within ±5% of train, against a floor of 37 (V1 on f7 has 39 on the same seeds, less 2). Condition 1 fails: **3 of 7** readiness measures lie inside the real train interval (follow-on enforced, first innings declared, 600-plus first innings), against the 5 required. V4 and V1 meet 2 of 7 each on the same seeds. Validation headline counts (read after the choice was pushed): V5 21, V4 20, V1 25 of 60.

### A9: the registered fallback is triggered

V5 fails the readiness test **and its draws (23.7%) lie outside the real train interval (16.7 to 22.8)**. By A9, the next proposed round is **a model step on late-innings wickets** (overs 81 on, and the fourth innings), aimed at draws, **not another captain-only round**.

## 5. Proposed owner decisions

1. **Captain V5: not ready for the game pull request (registered test: 3 of 7, needs 5; band floor met).** V5 is the closest red-ball captain so far: it brings every captain-controlled first-innings and follow-on measure inside the real intervals, has the lowest draw rate and captain objective of any arm on f7, and ties V1's best band count against train (39). Its four misses (draws, mean target, chase win just outside, innings victories) all point to the last part of the match, where wickets fall too slowly.
2. **Next step, as registered (A9): a model step on late-innings wickets** (proposed). A registered round that adds a term for overs 81 on, and for the fourth innings if needed, to f7 (aimed at `overs81on.wicketsPer10Overs`, -7.5% here, with draws and the chase draw rate as the measures it should move), fitted on fresh seeds with V5 at q4 fixed, then V5 re-measured on fresh seeds against the same readiness test. Not another captain-only round. That is a separate owner decision.
3. **Alternatives for the owner:** (a) stop the red-ball calibration here and keep the current captain V1; (b) take V5 to a game pull request against the registered test, accepting four misses (that would be an owner decision, not a pass). Neither is proposed.
4. **No release decision follows from this round.** Neither f6 nor f7 is released; the holdout has not been read.

## 6. Checks

Run on `96af348` (the last commit with code or data; the next commit adds only this section). Branch based on `main` at `0d7fbf2`, Linux container, Node 22.

| Check | Command | Result |
| --- | --- | --- |
| Build | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | PASS (exit 0) |
| Type check | `NODE_OPTIONS=--max-old-space-size=4096 npm run typecheck` | PASS (exit 0) |
| Lint | `npm run lint` | PASS (exit 0) |
| Research unit tests | `npx vitest run --maxWorkers=2 tests/unit/stage-e-*.test.ts tests/unit/stage-d-*.test.ts` | PASS (13 files, 80 tests, exit 0), including the fresh-seed lists, the tuning and measurement file guards, the V5 grid and rules, the choice rule, the readiness verdict, and V5 at V4's constants giving V4's command at every state of a whole match on f7 |
| Vectors | `npm run vectors:check` | PASS (24 random-address and 8 state-hash vectors) |
| Scope | `git diff --name-only origin/main...HEAD` | PASS: only `docs/pavilion/stage-e/` (this page, `e6-analysis.json`, `tune-e6/choice.json`), `scripts/stage-e/` (`e1-red-game.ts` gains the `captain-v5` driver and exports `researchAdvance`; `e6-*` new) and `tests/unit/stage-e-red-ball-round6.test.ts` |
| Order | registration `6c4c2c1` (draft #264 opened) before any candidate ran; choice `8586c59` pushed before any measurement arm and before validation was read; results `96af348` | PASS |
| Holdout | every real-data reader refuses the holdout; `e6-tune.ts` also refuses validation and any file off f7 or the tuning repeats | PASS: the holdout was not read |
| Fresh seeds | `e6-tune.ts` refuses a game file with any repeat outside 70 to 73 and `e6-analyse.ts` one outside 80 to 89; unit test on the lists | PASS |

NOT RUN: the browser suites and `verify:09:core` (no game file changed); hosted CI runs `pr-gate` on the pull request.
