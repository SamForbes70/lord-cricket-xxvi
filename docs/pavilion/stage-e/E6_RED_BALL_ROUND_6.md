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

### Deviations from Part A (so far)

- **One operational restart in the tuning.** The background job running the grid reached the session's two-hour limit during the second part of q8 (q1 to q7 and q8's first part saved). The unfinished part (repeats 72 and 73, no records written) was removed and the script was run again; it resumed from the saved parts. The harness is deterministic, so the replay gives the same records.

Measurement results to follow.
